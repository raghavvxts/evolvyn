import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  notificationDefaults,
  notificationSettingsSchema,
} from "../src/domains/notifications/schemas";
import {
  telegramLink,
  tokenHash,
  verifyTelegramSecret,
} from "../src/domains/notifications/telegram";
import { createTestDatabase, withRole, alice, bob } from "./helpers/database";
import type { DeliveryLease } from "../src/notifications/worker";
test("notification input and Telegram trust boundaries", () => {
  assert.equal(
    notificationSettingsSchema.safeParse(notificationDefaults).success,
    true,
  );
  for (const patch of [
    { timeZone: "Mars/Base" },
    { quietHours: { enabled: true, start: "09:00", end: "09:00" } },
    { paused: "false" },
    { botToken: "secret" },
  ])
    assert.equal(
      notificationSettingsSchema.safeParse({
        ...notificationDefaults,
        ...patch,
      }).success,
      false,
    );
  const code = "a".repeat(43);
  const update = {
    update_id: 1,
    message: {
      text: `/start ${code}`,
      chat: { id: 123, type: "private" },
      from: { id: 123, is_bot: false },
    },
  };
  assert.deepEqual(telegramLink(update), {
    updateId: 1,
    tokenHash: tokenHash(code),
    chatId: "123",
  });
  assert.equal(
    telegramLink({
      ...update,
      message: { ...update.message, from: { id: 124, is_bot: false } },
    }),
    null,
  );
  assert.equal(
    telegramLink({
      ...update,
      message: { ...update.message, chat: { id: 123, type: "group" } },
    }),
    null,
  );
  assert.equal(
    telegramLink({
      ...update,
      message: { ...update.message, text: "/start username" },
    }),
    null,
  );
  assert.equal(
    telegramLink({
      ...update,
      message: { ...update.message, from: { id: 123, is_bot: true } },
    }),
    null,
  );
  assert.equal(verifyTelegramSecret("secret", "secret"), true);
  for (const value of [null, "", "wrong", "secret-longer"])
    assert.equal(verifyTelegramSecret(value, "secret"), false);
});
test("global notification policy, verified destinations, quiet hours and digest outbox", async (t) => {
  const db = await createTestDatabase();
  const owner = <T>(fn: () => Promise<T>, user = alice) =>
    withRole(db, "authenticated", user, fn);
  const service = <T>(fn: () => Promise<T>) =>
    withRole(db, "service_role", "", fn);
  const settings = () => {
    const s = structuredClone(notificationDefaults);
    s.channels.email.enabled = s.channels.telegram.enabled = true;
    s.channels.email.frequency = "immediate";
    return s;
  };
  async function save(s = settings(), user = alice) {
    const r = await db.query<{ version: number }>(
      "select version from public.notification_preferences where user_id=$1",
      [user],
    );
    return owner(
      () =>
        db.query(
          "select public.update_notification_preferences($1,$2::jsonb)",
          [Number(r.rows[0]?.version ?? 0), JSON.stringify(s)],
        ),
      user,
    );
  }
  async function bind(user = alice) {
    await db.query(
      "update auth.users set email=$2,email_confirmed_at=now() where id=$1",
      [user, `${user}@example.test`],
    );
    const r = await db.query<{ version: number }>(
      "select version from public.notification_destinations where user_id=$1 and channel='email'",
      [user],
    );
    return owner(
      () =>
        db.query(
          "select public.set_notification_destination('email',$1,'bind_email')",
          [Number(r.rows[0]?.version ?? 0)],
        ),
      user,
    );
  }
  async function alert(
    channel = "email",
    title = "Observed event",
    user = alice,
    severity = "medium",
  ) {
    const id = randomUUID();
    const delivery = randomUUID();
    await db.query(
      "insert into public.notification_events(id,user_id,module_id,severity,title,body,dedupe_key) values($1::uuid,$2,'briefing',$3,$4,'Source details',$1::text)",
      [id, user, severity, title],
    );
    await db.query(
      "insert into public.notification_deliveries(id,user_id,event_id,channel,idempotency_key) values($1::uuid,$2,$3,$4,$1::text)",
      [delivery, user, id, channel],
    );
    return delivery;
  }
  async function claim(limit = 1) {
    return (
      await service(() =>
        db.query<{ items: DeliveryLease[] }>(
          "select public.claim_notification_deliveries($1,60) as items",
          [limit],
        ),
      )
    ).rows[0]!.items;
  }
  async function authorize(row: DeliveryLease) {
    return (
      await service(() =>
        db.query<{ policy: { action: string; reason?: string } }>(
          "select public.check_notification_delivery($1,$2) as policy",
          [row.id, row.lease_token],
        ),
      )
    ).rows[0]!.policy;
  }
  async function finish(
    row: DeliveryLease,
    outcome = "accepted",
    retryable = false,
  ) {
    return (
      await service(() =>
        db.query<{ ok: boolean }>(
          "select public.finish_notification_delivery($1,$2,$3,$4,null,$5,0) as ok",
          [
            row.id,
            row.lease_token,
            outcome,
            outcome === "accepted" ? "test-provider" : null,
            retryable,
          ],
        ),
      )
    ).rows[0]!.ok;
  }
  const state = async (id: string) =>
    (
      await db.query<{
        status: string;
        error_code: string;
        attempts: number;
        send_attempts: number;
      }>("select * from public.notification_deliveries where id=$1", [id])
    ).rows[0]!;
  try {
    for (const user of [alice, bob])
      await owner(
        () =>
          db.query("select public.save_module_config('briefing',$1::jsonb)", [
            JSON.stringify({
              enabled: true,
              notifications: { email: true, telegram: true },
            }),
          ]),
        user,
      );
    t.beforeEach(async () => {
      await db.exec(
        "delete from public.notification_digests;delete from public.notification_events;delete from public.notification_preferences;delete from app_private.telegram_link_tokens;delete from public.notification_destinations;delete from app_private.telegram_link_updates;delete from public.api_rate_limits;update auth.users set email=null,email_confirmed_at=null;update public.module_configs set enabled=true;",
      );
    });
    await t.test(
      "defaults opt out; owner settings are strict, versioned, isolated and auditable",
      async () => {
        assert.deepEqual(
          (
            await db.query<{ s: unknown }>(
              "select app_private.notification_defaults() as s",
            )
          ).rows[0]!.s,
          notificationDefaults,
        );
        const id = await alert();
        assert.deepEqual(await claim(), []);
        assert.equal((await state(id)).error_code, "channel_disabled");
        await save();
        await assert.rejects(
          owner(() =>
            db.query(
              "select public.update_notification_preferences(0,$1::jsonb)",
              [JSON.stringify(settings())],
            ),
          ),
          /version_conflict/,
        );
        for (const bad of [
          { ...settings(), paused: "false" },
          { ...settings(), channels: {} },
          { ...settings(), timeZone: "Mars/Base" },
          { ...settings(), secret: "no" },
        ])
          await assert.rejects(
            save(bad as ReturnType<typeof settings>),
            /invalid_input/,
          );
        assert.equal(
          (
            await owner(
              () => db.query("select * from public.notification_preferences"),
              bob,
            )
          ).rows.length,
          0,
        );
        assert.equal(
          (
            await db.query(
              "select * from public.audit_events where action='notification_preferences_updated'",
            )
          ).rows.length,
          1,
        );
      },
    );
    await t.test(
      "email is derived only from confirmed Auth and revision changes never retarget queued sends",
      async () => {
        await save();
        await assert.rejects(
          owner(() =>
            db.query(
              "select public.set_notification_destination('email',0,'bind_email')",
            ),
          ),
          /email_not_verified/,
        );
        const id = await alert();
        assert.deepEqual(await claim(), []);
        assert.equal((await state(id)).status, "blocked");
        await bind();
        await owner(() =>
          db.query("select public.retry_notification_delivery($1)", [id]),
        );
        const row = (await claim())[0]!;
        assert.equal(row.destination.address, `${alice}@example.test`);
        await db.query(
          "update auth.users set email='new@example.test' where id=$1",
          [alice],
        );
        assert.equal((await authorize(row)).reason, "email_not_verified");
        await bind();
        assert.equal((await authorize(row)).reason, "destination_unavailable");
        assert.equal((await state(id)).send_attempts, 0);
      },
    );
    await t.test(
      "Telegram links are expiring, single-use, version fenced and update-deduplicated",
      async () => {
        const hash = tokenHash("a".repeat(43));
        await owner(() =>
          db.query(
            "select public.set_notification_destination('telegram',0,'link_telegram',$1)",
            [hash],
          ),
        );
        const consume = (update: number, h = hash, chat = "123") =>
          service(() =>
            db.query<{ ok: boolean }>(
              "select public.consume_telegram_link($1,$2,$3) as ok",
              [update, h, chat],
            ),
          );
        assert.equal((await consume(1, "b".repeat(64))).rows[0]!.ok, false);
        assert.equal((await consume(2)).rows[0]!.ok, true);
        assert.equal((await consume(2)).rows[0]!.ok, false);
        assert.equal((await consume(3)).rows[0]!.ok, false);
        await assert.rejects(
          owner(() =>
            db.query(
              "select public.set_notification_destination('telegram',1,'unlink')",
            ),
          ),
          /version_conflict/,
        );
        await owner(() =>
          db.query(
            "select public.set_notification_destination('telegram',2,'unlink')",
          ),
        );
        await owner(() =>
          db.query(
            "select public.set_notification_destination('telegram',3,'link_telegram',$1)",
            [hash],
          ),
        );
        await db.exec(
          "update app_private.telegram_link_tokens set expires_at=now()-interval '1 second'",
        );
        assert.equal((await consume(4)).rows[0]!.ok, false);
        assert.equal(
          (
            await db.query<{ address: string | null }>(
              "select address from public.notification_destinations where channel='telegram'",
            )
          ).rows[0]!.address,
          null,
        );
        await assert.rejects(
          owner(() =>
            db.query("select public.consume_telegram_link(5,$1,'123')", [hash]),
          ),
          /permission denied/,
        );
      },
    );
    await t.test(
      "pause, minimum severity, module toggles and channel toggles apply before sending",
      async () => {
        await bind();
        const s = settings();
        s.paused = true;
        await save(s);
        const id = await alert();
        assert.deepEqual(await claim(), []);
        assert.equal((await state(id)).attempts, 0);
        s.paused = false;
        s.minimumSeverity = "high";
        await save(s);
        await db.exec(
          "update public.notification_deliveries set next_attempt_at=now()-interval '1 second'",
        );
        assert.deepEqual(await claim(), []);
        assert.equal((await state(id)).status, "suppressed");
        s.minimumSeverity = "informational";
        await save(s);
        await alert();
        const row = (await claim())[0]!;
        s.paused = true;
        await save(s);
        assert.equal((await authorize(row)).action, "defer");
        await finish(row, "deferred");
        assert.equal((await state(row.id)).send_attempts, 0);
        s.paused = false;
        s.channels.email.enabled = false;
        await save(s);
        await db.exec(
          "update public.notification_deliveries set next_attempt_at=now()-interval '1 second'",
        );
        assert.deepEqual(await claim(), []);
        assert.equal((await state(row.id)).status, "suppressed");
      },
    );
    await t.test(
      "quiet hours use local time across midnight and DST; weekly digest slots are deterministic",
      async () => {
        const s = settings();
        s.quietHours = { enabled: true, start: "22:00", end: "07:00" };
        s.timeZone = "Asia/Kolkata";
        const quiet = async (at: string) =>
          (
            await db.query<{ t: Date }>(
              "select app_private.quiet_end($1,$2::jsonb) as t",
              [at, JSON.stringify(s)],
            )
          ).rows[0]!.t.toISOString();
        assert.equal(
          await quiet("2026-12-20T18:30:00Z"),
          "2026-12-21T01:30:00.000Z",
        );
        assert.equal(
          await quiet("2026-12-20T12:00:00Z"),
          "2026-12-20T12:00:00.000Z",
        );
        s.timeZone = "America/New_York";
        s.quietHours = { enabled: true, start: "01:00", end: "03:00" };
        assert.equal(
          await quiet("2026-03-08T06:30:00Z"),
          "2026-03-08T07:00:00.000Z",
        );
        assert.equal(
          await quiet("2026-11-01T05:30:00Z"),
          "2026-11-01T08:00:00.000Z",
        );
        s.timeZone = "Asia/Kolkata";
        s.channels.email.frequency = "weekly";
        s.channels.email.weeklyDay = 1;
        const due = (
          await db.query<{ t: Date }>(
            "select app_private.digest_due('2026-12-20T12:00:00Z',$1::jsonb,'email') as t",
            [JSON.stringify(s)],
          )
        ).rows[0]!.t;
        assert.equal(due.toISOString(), "2026-12-21T03:30:00.000Z");
      },
    );
    await t.test(
      "critical bypass is explicit; ordinary work waits without consuming attempts",
      async () => {
        await bind();
        const s = settings();
        s.timeZone = "UTC";
        const now = new Date();
        const start = new Date(now.getTime() - 60000)
          .toISOString()
          .slice(11, 16);
        const end = new Date(now.getTime() + 120000)
          .toISOString()
          .slice(11, 16);
        s.quietHours = { enabled: true, start, end };
        await save(s);
        const id = await alert("email", "Critical", alice, "critical");
        assert.deepEqual(await claim(), []);
        assert.equal((await state(id)).attempts, 0);
        s.criticalBypassQuiet = true;
        await save(s);
        await db.exec(
          "update public.notification_deliveries set next_attempt_at=now()-interval '1 second'",
        );
        assert.equal((await claim()).length, 1);
      },
    );
    await t.test(
      "digests freeze bounded source content and recipient; retries and member acceptance deduplicate",
      async () => {
        await bind();
        const s = settings();
        s.channels.email.frequency = "daily";
        await save(s);
        const a = await alert("email", "First observation");
        const b = await alert("email", "Second observation");
        assert.deepEqual(await claim(), []);
        assert.equal((await state(a)).attempts, 0);
        await db.exec(
          "update public.notification_deliveries set created_at=now()-interval '2 days',next_attempt_at=now()-interval '1 second'",
        );
        const row = (await claim())[0]!;
        assert.ok(row.digest_id);
        assert.equal(row.event_id, null);
        assert.match(row.body, /First observation/);
        assert.match(row.body, /Second observation/);
        assert.ok(row.body.length <= 3500);
        assert.equal((await state(a)).status, "batched");
        assert.equal((await state(b)).status, "batched");
        await assert.rejects(
          owner(() =>
            db.query("select public.retry_notification_delivery($1)", [a]),
          ),
          /outbox_not_retryable/,
        );
        assert.equal((await authorize(row)).action, "send");
        assert.equal(await finish(row, "failed", true), true);
        await alert("email", "New observation outside frozen batch");
        await db.query(
          "update public.notification_deliveries set next_attempt_at=now()-interval '1 second' where id=$1",
          [row.id],
        );
        const retry = (await claim())[0]!;
        assert.equal(retry.idempotency_key, row.idempotency_key);
        assert.equal(retry.body, row.body);
        assert.equal(await finish(row), false);
        assert.equal((await authorize(retry)).action, "send");
        assert.equal(await finish(retry), true);
        assert.equal((await state(a)).status, "accepted");
        assert.equal((await state(b)).status, "accepted");
        assert.equal(
          (await db.query("select * from public.notification_digests")).rows
            .length,
          1,
        );
      },
    );
    await t.test(
      "frozen digest policy changes block replay; missing members cannot leak retained content",
      async () => {
        await bind();
        const s = settings();
        s.channels.email.frequency = "daily";
        await save(s);
        const id = await alert();
        await db.exec(
          "update public.notification_deliveries set created_at=now()-interval '2 days'",
        );
        const row = (await claim())[0]!;
        s.minimumSeverity = "critical";
        await save(s);
        assert.equal((await authorize(row)).reason, "digest_policy_changed");
        await db.query(
          "delete from public.notification_events where id=(select event_id from public.notification_deliveries where id=$1)",
          [id],
        );
        assert.equal((await authorize(row)).reason, "digest_member_missing");
      },
    );
    await t.test(
      "digest size is bounded, source opt-out is honored, and quiet deferral preserves frozen content",
      async () => {
        await bind();
        const s = settings();
        s.channels.email.frequency = "daily";
        await save(s);
        for (let i = 0; i < 12; i++) await alert("email", `Finding ${i}`);
        await db.exec(
          "update public.notification_deliveries set created_at=now()-interval '2 days'",
        );
        const rows = await claim(2);
        assert.equal(rows.length, 2);
        const counts = await db.query<{ count: number }>(
          "select count(*)::integer as count from public.notification_digest_items group by digest_id order by count(*) desc",
        );
        assert.deepEqual(
          counts.rows.map((r) => r.count),
          [10, 2],
        );
        for (const row of rows) assert.ok(row.body.length <= 3500);
        await db.exec("update public.module_configs set enabled=false");
        assert.equal(
          (await authorize(rows[0]!)).reason,
          "digest_member_policy_changed",
        );
        await db.exec("update public.module_configs set enabled=true");
        const tomorrow = new Date(Date.now() + 86400000).toISOString();
        const quiet = settings();
        quiet.channels.email.frequency = "daily";
        quiet.quietHours = { enabled: true, start: "00:00", end: "23:59" };
        // Same stored policy version, simulated clock only: a natural quiet window defers a frozen batch.
        await db.query(
          "update public.notification_preferences set settings=$1::jsonb where user_id=$2",
          [JSON.stringify(quiet), alice],
        );
        const p = (
          await db.query<{ p: { action: string } }>(
            "select app_private.delivery_policy($1,$2) as p",
            [rows[0]!.id, tomorrow.slice(0, 11) + "12:00:00Z"],
          )
        ).rows[0]!.p;
        assert.equal(p.action, "defer");
        assert.equal(
          (
            await db.query<{ body: string }>(
              "select body from public.notification_digests where id=$1",
              [rows[0]!.digest_id],
            )
          ).rows[0]!.body,
          rows[0]!.body,
        );
      },
    );
    await t.test(
      "digest member acceptance rolls back if its envelope lease expires during propagation",
      async () => {
        await bind();
        const s = settings();
        s.channels.email.frequency = "daily";
        await save(s);
        const member = await alert();
        await db.exec(
          "update public.notification_deliveries set created_at=now()-interval '2 days'",
        );
        const row = (await claim())[0]!;
        await authorize(row);
        await db.exec(`create function public.test_expire_digest() returns trigger language plpgsql as $$ begin
        if new.status='accepted' and old.status='batched' then update public.notification_deliveries set lease_expires_at=clock_timestamp()-interval '1 second' where digest_id=(select digest_id from public.notification_digest_items where delivery_id=new.id);end if;return new;end;$$;
        create trigger test_expire_digest before update on public.notification_deliveries for each row execute function public.test_expire_digest();`);
        try {
          assert.equal(await finish(row), false);
          assert.equal((await state(member)).status, "batched");
          assert.equal((await state(row.id)).status, "sending");
        } finally {
          await db.exec(
            "drop trigger test_expire_digest on public.notification_deliveries;drop function public.test_expire_digest()",
          );
        }
      },
    );
    await t.test(
      "Telegram destination cannot be shared across owners and unlink invalidates an in-flight recipient",
      async () => {
        const hash = tokenHash("a".repeat(43));
        const hash2 = tokenHash("b".repeat(43));
        await owner(() =>
          db.query(
            "select public.set_notification_destination('telegram',0,'link_telegram',$1)",
            [hash],
          ),
        );
        await service(() =>
          db.query("select public.consume_telegram_link(1,$1,'123')", [hash]),
        );
        await owner(
          () =>
            db.query(
              "select public.set_notification_destination('telegram',0,'link_telegram',$1)",
              [hash2],
            ),
          bob,
        );
        assert.equal(
          (
            await service(() =>
              db.query<{ ok: boolean }>(
                "select public.consume_telegram_link(2,$1,'123') as ok",
                [hash2],
              ),
            )
          ).rows[0]!.ok,
          false,
        );
        await save();
        await alert("telegram");
        const row = (await claim())[0]!;
        await owner(() =>
          db.query(
            "select public.set_notification_destination('telegram',2,'unlink')",
          ),
        );
        assert.equal((await authorize(row)).reason, "destination_unavailable");
        assert.equal((await state(row.id)).send_attempts, 0);
        await assert.rejects(
          owner(() =>
            db.query("select public.check_notification_delivery($1,$2)", [
              row.id,
              row.lease_token,
            ]),
          ),
          /permission denied/,
        );
      },
    );
    await t.test(
      "policy deferrals preserve provider budget while repeated pre-provider failures dead-letter",
      async () => {
        await bind();
        await save();
        const id = await alert();
        for (let i = 0; i < 7; i++) {
          const row = (await claim())[0]!;
          assert.equal(await finish(row, "deferred"), true);
          await db.query(
            "update public.notification_deliveries set next_attempt_at=now()-interval '1 second' where id=$1",
            [id],
          );
        }
        assert.equal((await state(id)).send_attempts, 0);
        for (let i = 0; i < 5; i++) {
          const row = (await claim())[0]!;
          assert.equal(await finish(row, "failed", true), true);
          await db.query(
            "update public.notification_deliveries set next_attempt_at=now()-interval '1 second' where id=$1",
            [id],
          );
        }
        assert.equal((await state(id)).status, "failed");
        assert.equal((await state(id)).send_attempts, 0);
        await owner(() =>
          db.query("select public.retry_notification_delivery($1)", [id]),
        );
        const row = (await claim())[0]!;
        assert.equal((await authorize(row)).action, "send");
        assert.equal((await authorize(row)).action, "send");
        assert.equal((await state(id)).send_attempts, 1);
        assert.equal(await finish(row), true);
      },
    );
    await t.test(
      "late authorization expiry rolls back provider-start markers and budget",
      async () => {
        await bind();
        await save();
        await alert();
        const row = (await claim())[0]!;
        await db.exec(`create function public.test_expire_authorization() returns trigger language plpgsql as $$ begin
        update public.notification_deliveries set lease_expires_at=clock_timestamp()-interval '1 second' where id=new.delivery_id;return new;end;$$;
        create trigger test_expire_authorization before update of provider_started_at on public.notification_delivery_attempts for each row execute function public.test_expire_authorization();`);
        try {
          assert.equal((await authorize(row)).reason, "lease_lost");
          assert.equal((await state(row.id)).send_attempts, 0);
          assert.equal(
            (
              await db.query<{ provider_started_at: Date | null }>(
                "select provider_started_at from public.notification_delivery_attempts where delivery_id=$1",
                [row.id],
              )
            ).rows[0]!.provider_started_at,
            null,
          );
        } finally {
          await db.exec(
            "drop trigger test_expire_authorization on public.notification_delivery_attempts;drop function public.test_expire_authorization()",
          );
        }
      },
    );
    await t.test(
      "uncertain external acceptance cannot be retried without reconciliation",
      async () => {
        await bind();
        await save();
        await alert();
        const row = (await claim())[0]!;
        await authorize(row);
        await service(() =>
          db.query(
            "select public.finish_notification_delivery($1,$2,'blocked',null,'delivery_uncertain',false,0)",
            [row.id, row.lease_token],
          ),
        );
        await assert.rejects(
          owner(() =>
            db.query("select public.retry_notification_delivery($1)", [row.id]),
          ),
          /outbox_not_retryable/,
        );
        assert.equal((await state(row.id)).status, "blocked");
        assert.deepEqual(await claim(), []);
        await db.query(
          "update public.notification_deliveries set error_code='legacy_delivery_uncertain' where id=$1",
          [row.id],
        );
        await assert.rejects(
          owner(() =>
            db.query("select public.retry_notification_delivery($1)", [row.id]),
          ),
          /outbox_not_retryable/,
        );
      },
    );
    await t.test(
      "new tables enforce owner RLS; private policy and token storage cannot be read or forged",
      async () => {
        await bind();
        const s = settings();
        s.channels.email.frequency = "daily";
        await save(s);
        await alert();
        await db.exec(
          "update public.notification_deliveries set created_at=now()-interval '2 days'",
        );
        await claim();
        for (const table of [
          "notification_preferences",
          "notification_destinations",
          "notification_digests",
          "notification_digest_items",
        ]) {
          assert.ok(
            (await owner(() => db.query(`select * from public.${table}`))).rows
              .length > 0,
            table,
          );
          assert.equal(
            (await owner(() => db.query(`select * from public.${table}`), bob))
              .rows.length,
            0,
            table,
          );
          await assert.rejects(
            owner(() => db.query(`delete from public.${table}`)),
            /permission denied/,
          );
          await assert.rejects(
            service(() => db.query(`select * from public.${table}`)),
            /permission denied/,
          );
          await assert.rejects(
            withRole(db, "anon", "", () =>
              db.query(`select * from public.${table}`),
            ),
            /permission denied/,
          );
        }
        const destination = (
          await db.query<{ id: string }>(
            "select id from public.notification_destinations where user_id=$1",
            [alice],
          )
        ).rows[0]!.id;
        await assert.rejects(
          db.query(
            "insert into public.notification_digests(user_id,channel,frequency,policy_version,destination_id,destination_version,title,body,severity) values($1,'email','daily',1,$2,1,'No','No','medium')",
            [bob, destination],
          ),
          /foreign key/,
        );
        const wrappers = await db.query<{
          proname: string;
          prosecdef: boolean;
        }>(
          "select proname,prosecdef from pg_proc join pg_namespace n on n.oid=pronamespace where n.nspname='public' and proname in ('update_notification_preferences','set_notification_destination','consume_telegram_link','check_notification_delivery')",
        );
        assert.equal(wrappers.rows.length, 4);
        assert.ok(wrappers.rows.every((r) => !r.prosecdef));
        for (const role of ["authenticated", "service_role"] as const) {
          await assert.rejects(
            withRole(db, role, alice, () =>
              db.query("select * from app_private.telegram_link_tokens"),
            ),
            /permission denied/,
          );
          await assert.rejects(
            withRole(db, role, alice, () =>
              db.query("select app_private.delivery_policy($1,now())", [
                randomUUID(),
              ]),
            ),
            /permission denied/,
          );
        }
      },
    );
  } finally {
    await db.close();
  }
});
