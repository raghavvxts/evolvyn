import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { notificationDefaults } from "../src/domains/notifications/schemas";
import { createTestDatabase, withRole, alice, bob } from "./helpers/database";
const config = {
  enabled: true,
  notifications: { telegram: true, email: true },
};
const finding = (
  key = "observation",
  correlationKey = "incident:one",
  notify = true,
) => ({
  key,
  type: "module.finding",
  version: 1,
  correlationKey,
  payload: {
    subject: "Website unavailable",
    details: "HTTP check observed a failure.",
    severity: "high",
    notify,
  },
});
type Job = {
  id: string;
  lease_token: string;
  effect_key: string;
  user_id: string;
};
type Receipt = {
  id: string;
  lease_token: string;
  event_id: string;
  attempts: number;
  user_id: string;
};
type Delivery = {
  id: string;
  lease_token: string;
  channel: string;
  idempotency_key: string;
  event_id: string;
  user_id: string;
  module_id: string;
  body: string;
};
test("lease-fenced results, domain events and notification outbox", async (t) => {
  const db = await createTestDatabase();
  const as = <T>(user: string, fn: () => Promise<T>) =>
    withRole(db, "authenticated", user, fn);
  const service = <T>(fn: () => Promise<T>) =>
    withRole(db, "service_role", "", fn);
  async function enqueue(user = alice, module = "briefing") {
    const id = (
      await as(user, () =>
        db.query<{ id: string }>(
          "select public.enqueue_module_job($1,$2) as id",
          [module, randomUUID()],
        ),
      )
    ).rows[0]!.id;
    const job = (
      await service(() =>
        db.query<Job>("select * from public.claim_jobs(1,60)"),
      )
    ).rows[0]!;
    assert.equal(job.id, id);
    return job;
  }
  async function complete(
    job: Job,
    events: unknown[] = [finding()],
    data: unknown = { observed: true },
    outcome = "succeeded",
  ) {
    return (
      await service(() =>
        db.query<{ ok: boolean }>(
          "select public.complete_job($1,$2,$3,$4,null,$5::jsonb,$6::jsonb) as ok",
          [
            job.id,
            job.lease_token,
            outcome,
            "Observation recorded",
            JSON.stringify(data),
            JSON.stringify(events),
          ],
        ),
      )
    ).rows[0]!.ok;
  }
  async function publish(
    events: unknown[] = [finding()],
    user = alice,
    module = "briefing",
  ) {
    const job = await enqueue(user, module);
    assert.equal(await complete(job, events), true);
    return job;
  }
  const claimReceipt = async () =>
    (
      await service(() =>
        db.query<Receipt>(
          "select * from public.claim_domain_consumptions(1,60)",
        ),
      )
    ).rows[0];
  const finishReceipt = async (row: Receipt, success = true) =>
    (
      await service(() =>
        db.query<{ ok: boolean }>(
          "select public.finish_domain_consumption($1,$2,$3,$4) as ok",
          [
            row.id,
            row.lease_token,
            success,
            success ? null : "consumer_failed",
          ],
        ),
      )
    ).rows[0]!.ok;
  async function consume() {
    const row = await claimReceipt();
    assert.ok(row);
    assert.equal(await finishReceipt(row), true);
    return row;
  }
  const claimDeliveries = async (limit = 1) =>
    (
      await service(() =>
        db.query<{ items: Delivery[] }>(
          "select public.claim_notification_deliveries($1,60) as items",
          [limit],
        ),
      )
    ).rows[0]!.items;
  const finishDelivery = async (
    row: Delivery,
    outcome = "accepted",
    retryable = false,
    retryAfter = 0,
    providerId: string | null = "provider-123",
  ) =>
    (
      await service(async () => {
        await db.query("select public.authorize_notification_delivery($1,$2)", [
          row.id,
          row.lease_token,
        ]);
        return db.query<{ ok: boolean }>(
          "select public.finish_notification_delivery($1,$2,$3,$4,$5,$6,$7) as ok",
          [
            row.id,
            row.lease_token,
            outcome,
            providerId,
            outcome === "failed" ? "provider_error" : null,
            retryable,
            retryAfter,
          ],
        );
      })
    ).rows[0]!.ok;
  const count = async (table: string) =>
    Number(
      (
        await db.query<{ count: number }>(
          `select count(*) as count from public.${table}`,
        )
      ).rows[0]!.count,
    );
  try {
    for (const user of [alice, bob])
      for (const module of ["briefing", "project-sentinel"])
        await as(user, () =>
          db.query("select public.save_module_config($1,$2::jsonb)", [
            module,
            JSON.stringify(config),
          ]),
        );
    for (const user of [alice, bob]) {
      await db.query(
        "update auth.users set email=$2,email_confirmed_at=now() where id=$1",
        [user, `${user}@example.test`],
      );
      const settings = structuredClone(notificationDefaults);
      settings.channels.email.enabled =
        settings.channels.telegram.enabled = true;
      settings.channels.email.frequency = "immediate";
      await as(user, () =>
        db.query("select public.update_notification_preferences(0,$1::jsonb)", [
          JSON.stringify(settings),
        ]),
      );
      await as(user, () =>
        db.query(
          "select public.set_notification_destination('email',0,'bind_email')",
        ),
      );
      const hash = user === alice ? "a".repeat(64) : "b".repeat(64);
      await as(user, () =>
        db.query(
          "select public.set_notification_destination('telegram',0,'link_telegram',$1)",
          [hash],
        ),
      );
      await service(() =>
        db.query("select public.consume_telegram_link($1,$2,$3)", [
          user === alice ? 1 : 2,
          hash,
          user === alice ? "123" : "456",
        ]),
      );
    }
    t.beforeEach(async () => {
      await db.exec(
        "delete from public.notification_events; delete from public.jobs; delete from public.api_rate_limits;",
      );
      await db.query(
        "update public.module_configs set enabled=true,config=$1::jsonb",
        [JSON.stringify(config)],
      );
    });
    await t.test(
      "result, events and consumer receipt commit with job completion exactly once",
      async () => {
        const job = await enqueue();
        assert.equal(
          await complete({ ...job, lease_token: randomUUID() }),
          false,
        );
        assert.equal(await count("module_results"), 0);
        assert.equal(await complete(job), true);
        assert.equal(await complete(job), false);
        for (const table of [
          "module_results",
          "domain_events",
          "domain_event_consumptions",
        ])
          assert.equal(await count(table), 1);
        assert.equal(await count("notification_events"), 0);
        assert.equal(
          (
            await db.query<{ status: string }>(
              "select status from public.jobs where id=$1",
              [job.id],
            )
          ).rows[0]!.status,
          "succeeded",
        );
      },
    );
    await t.test(
      "invalid second event rolls back results, first event, receipts and job state",
      async () => {
        const job = await enqueue();
        await assert.rejects(
          complete(job, [
            finding(),
            { ...finding("bad"), type: "unregistered.action" },
          ]),
          /invalid_event/,
        );
        for (const table of [
          "module_results",
          "domain_events",
          "domain_event_consumptions",
        ])
          assert.equal(await count(table), 0);
        assert.equal(
          (
            await db.query<{ status: string }>(
              "select status from public.jobs where id=$1",
              [job.id],
            )
          ).rows[0]!.status,
          "running",
        );
        await assert.rejects(
          complete(job, [finding(), finding()]),
          /invalid_effects/,
        );
        await assert.rejects(
          complete(job, [finding()], { body: "x".repeat(9000) }),
          /invalid_effects/,
        );
        await assert.rejects(
          complete(job, [finding()], {}, "failed"),
          /invalid_effects/,
        );
        assert.equal(await complete(job), true);
      },
    );
    await t.test(
      "expired and superseded job leases cannot persist any effects",
      async () => {
        const job = await enqueue();
        await db.query(
          "update public.jobs set lease_expires_at=clock_timestamp()-interval '1 second' where id=$1",
          [job.id],
        );
        assert.equal(await complete(job), false);
        assert.equal(await count("module_results"), 0);
        await service(() => db.query("select public.reap_expired_jobs(50)"));
        await db.query(
          "update public.jobs set available_at=clock_timestamp()-interval '1 second' where id=$1",
          [job.id],
        );
        const reclaimed = (
          await service(() =>
            db.query<Job>("select * from public.claim_jobs(1,60)"),
          )
        ).rows[0]!;
        assert.notEqual(reclaimed.lease_token, job.lease_token);
        assert.equal(await complete(job), false);
        assert.equal(await complete(reclaimed), true);
      },
    );
    await t.test(
      "final lease fence rolls back effects if expiry occurs during persistence",
      async () => {
        const job = await enqueue();
        await db.exec(`create function pg_temp.expire_job_effect() returns trigger language plpgsql as $$ begin
     update public.jobs set lease_expires_at=clock_timestamp()-interval '1 second' where id=new.source_job_id;return new;end;$$;
     create trigger simulate_job_expiry after insert on public.module_results for each row execute function pg_temp.expire_job_effect();`);
        try {
          assert.equal(await complete(job), false);
          assert.equal(await count("module_results"), 0);
          assert.equal(await count("domain_events"), 0);
        } finally {
          await db.exec(
            "drop trigger simulate_job_expiry on public.module_results",
          );
        }
        assert.equal(await complete(job), true);
      },
    );
    await t.test(
      "stable effect identity deduplicates equivalent jobs and rejects changed replay",
      async () => {
        const first = await publish();
        const second = await enqueue();
        await db.query("update public.jobs set effect_key=$1 where id=$2", [
          first.effect_key,
          second.id,
        ]);
        assert.equal(await complete(second), true);
        assert.equal(await count("module_results"), 1);
        assert.equal(await count("domain_events"), 1);
        assert.equal(await count("domain_event_consumptions"), 1);
        const changed = await enqueue();
        await db.query("update public.jobs set effect_key=$1 where id=$2", [
          first.effect_key,
          changed.id,
        ]);
        await assert.rejects(
          complete(changed, [finding()], { observed: false }),
          /effect_conflict/,
        );
        assert.equal(await count("module_results"), 1);
      },
    );
    await t.test(
      "consumer creates one consolidated alert and independent channel rows across sources",
      async () => {
        await publish();
        await publish([finding("related")], alice, "project-sentinel");
        const first = await consume();
        await consume();
        assert.equal(await finishReceipt(first), false);
        assert.equal(await count("notification_events"), 1);
        assert.equal(await count("notification_event_sources"), 2);
        assert.equal(await count("notification_deliveries"), 2);
        assert.equal(await count("domain_event_attempts"), 2);
      },
    );
    await t.test(
      "correlation never leaks a source disabled on that delivery channel",
      async () => {
        await db.query(
          "update public.module_configs set config=jsonb_set(config,'{notifications,email}','false') where user_id=$1 and module_id='briefing'",
          [alice],
        );
        await publish();
        await consume();
        await publish(
          [
            {
              ...finding("related"),
              payload: {
                ...finding().payload,
                subject: "Project build failed",
                details: "Only this project opted into email.",
              },
            },
          ],
          alice,
          "project-sentinel",
        );
        await consume();
        const deliveries = await claimDeliveries(2);
        assert.equal(deliveries.length, 2);
        const email = deliveries.find((row) => row.channel === "email")!;
        assert.equal(email.module_id, "project-sentinel");
        assert.equal(email.body, "Only this project opted into email.");
        assert.equal(await count("notification_events"), 1);
      },
    );
    await t.test(
      "consumer expiry during alert creation rolls back alert, sources and outbox",
      async () => {
        await publish();
        const row = (await claimReceipt())!;
        await db.exec(`create function pg_temp.expire_consumption() returns trigger language plpgsql as $$ begin
    update public.domain_event_consumptions set lease_expires_at=clock_timestamp()-interval '1 second' where event_id=new.domain_event_id and status='running';return new;end;$$;
    create trigger simulate_consumption_expiry after insert on public.notification_deliveries for each row execute function pg_temp.expire_consumption();`);
        try {
          assert.equal(await finishReceipt(row), false);
          assert.equal(await count("notification_events"), 0);
          assert.equal(await count("notification_event_sources"), 0);
          assert.equal(await count("notification_deliveries"), 0);
        } finally {
          await db.exec(
            "drop trigger simulate_consumption_expiry on public.notification_deliveries",
          );
        }
        assert.equal(await finishReceipt(row), true);
        assert.equal(await count("notification_events"), 1);
      },
    );
    await t.test(
      "consumer retries back off, fence old tokens, dead-letter and support owner retry",
      async () => {
        await publish();
        const first = (await claimReceipt())!;
        await db.query(
          "update public.domain_event_consumptions set max_attempts=2 where id=$1",
          [first.id],
        );
        assert.equal(await claimReceipt(), undefined);
        assert.equal(await finishReceipt(first, false), true);
        assert.equal(await claimReceipt(), undefined);
        await db.query(
          "update public.domain_event_consumptions set available_at=clock_timestamp()-interval '1 second' where id=$1",
          [first.id],
        );
        const second = (await claimReceipt())!;
        assert.equal(await finishReceipt(first), false);
        assert.equal(await finishReceipt(second, false), true);
        assert.equal(
          (
            await db.query<{ status: string }>(
              "select status from public.domain_event_consumptions where id=$1",
              [first.id],
            )
          ).rows[0]!.status,
          "dead",
        );
        await assert.rejects(
          as(bob, () =>
            db.query("select public.retry_domain_consumption($1)", [first.id]),
          ),
          /outbox_not_found/,
        );
        await as(alice, () =>
          db.query("select public.retry_domain_consumption($1)", [first.id]),
        );
        await assert.rejects(
          as(alice, () =>
            db.query("select public.retry_domain_consumption($1)", [first.id]),
          ),
          /outbox_not_retryable/,
        );
        await consume();
        assert.equal(await count("notification_events"), 1);
        assert.equal(await count("domain_event_attempts"), 3);
      },
    );
    await t.test(
      "consumer reaper closes expired attempts and exhausts final attempt",
      async () => {
        await publish();
        const row = (await claimReceipt())!;
        await db.query(
          "update public.domain_event_consumptions set max_attempts=1,lease_expires_at=clock_timestamp()-interval '1 second' where id=$1",
          [row.id],
        );
        await service(() =>
          db.query("select public.reap_domain_consumptions(50)"),
        );
        assert.equal(await finishReceipt(row), false);
        assert.equal(
          (
            await db.query<{ status: string }>(
              "select status from public.domain_event_consumptions where id=$1",
              [row.id],
            )
          ).rows[0]!.status,
          "dead",
        );
        assert.equal(
          (
            await db.query<{ outcome: string }>(
              "select outcome from public.domain_event_attempts",
            )
          ).rows[0]!.outcome,
          "timed_out",
        );
      },
    );
    await t.test(
      "partial delivery success is retained; Retry-After and manual retry preserve identity",
      async () => {
        await publish();
        await consume();
        const rows = await claimDeliveries(2);
        const telegram = rows.find((row) => row.channel === "telegram")!;
        const email = rows.find((row) => row.channel === "email")!;
        assert.equal(await finishDelivery(telegram), true);
        await db.query(
          "update public.notification_deliveries set max_attempts=2 where id=$1",
          [email.id],
        );
        assert.equal(
          await finishDelivery(email, "failed", true, 120, null),
          true,
        );
        assert.equal((await claimDeliveries(2)).length, 0);
        assert.equal(
          (
            await db.query<{ ok: boolean }>(
              "select next_attempt_at>clock_timestamp()+interval '119 seconds' as ok from public.notification_deliveries where id=$1",
              [email.id],
            )
          ).rows[0]!.ok,
          true,
        );
        await db.query(
          "update public.notification_deliveries set next_attempt_at=clock_timestamp()-interval '1 second' where id=$1",
          [email.id],
        );
        const retry = (await claimDeliveries())[0]!;
        assert.equal(retry.id, email.id);
        assert.equal(retry.idempotency_key, email.idempotency_key);
        assert.notEqual(retry.lease_token, email.lease_token);
        assert.equal(await finishDelivery(email), false);
        assert.equal(
          await finishDelivery(retry, "failed", true, 0, null),
          true,
        );
        assert.equal(
          (
            await db.query<{ status: string }>(
              "select status from public.notification_deliveries where id=$1",
              [email.id],
            )
          ).rows[0]!.status,
          "failed",
        );
        await assert.rejects(
          as(bob, () =>
            db.query("select public.retry_notification_delivery($1)", [
              email.id,
            ]),
          ),
          /outbox_not_found/,
        );
        await as(alice, () =>
          db.query("select public.retry_notification_delivery($1)", [email.id]),
        );
        const manual = (await claimDeliveries())[0]!;
        assert.equal(manual.idempotency_key, email.idempotency_key);
        assert.equal(await finishDelivery(manual), true);
        await assert.rejects(
          as(alice, () =>
            db.query("select public.retry_notification_delivery($1)", [
              telegram.id,
            ]),
          ),
          /outbox_not_retryable/,
        );
        assert.equal(await count("notification_deliveries"), 2);
        assert.equal(await count("notification_delivery_attempts"), 4);
      },
    );
    await t.test(
      "delivery acceptance requires provider evidence; expired leases are recovered safely",
      async () => {
        await publish();
        await consume();
        const row = (await claimDeliveries())[0]!;
        await assert.rejects(
          finishDelivery(row, "accepted", false, 0, null),
          /invalid_input/,
        );
        await db.query(
          "update public.notification_deliveries set lease_expires_at=clock_timestamp()-interval '1 second' where id=$1",
          [row.id],
        );
        assert.equal(await finishDelivery(row), false);
        await service(() =>
          db.query("select public.reap_notification_deliveries(50)"),
        );
        await db.query(
          "update public.notification_deliveries set next_attempt_at=clock_timestamp()-interval '1 second' where id=$1",
          [row.id],
        );
        const retry = (await claimDeliveries(2)).find(
          (item) => item.id === row.id,
        )!;
        assert.equal(retry.idempotency_key, row.idempotency_key);
        assert.equal(await finishDelivery(row), false);
        assert.equal(await finishDelivery(retry), true);
      },
    );
    await t.test(
      "module settings suppress pending work and authorization is rechecked before send",
      async () => {
        const job = await enqueue();
        await db.query(
          "update public.module_configs set enabled=false where user_id=$1 and module_id='briefing'",
          [alice],
        );
        assert.equal(await complete(job), true);
        assert.equal(await count("module_results"), 0);
        await db.query(
          "update public.module_configs set enabled=true where user_id=$1 and module_id='briefing'",
          [alice],
        );
        await publish();
        const row = (await claimReceipt())!;
        await db.query(
          "update public.module_configs set enabled=false where user_id=$1 and module_id='briefing'",
          [alice],
        );
        assert.equal(await finishReceipt(row), true);
        assert.equal(await count("notification_events"), 0);
        await db.query(
          "update public.module_configs set enabled=true where user_id=$1 and module_id='briefing'",
          [alice],
        );
        await publish([finding("other", "incident:two")]);
        await consume();
        const delivery = (await claimDeliveries())[0]!;
        await db.query(
          "update public.module_configs set config=jsonb_set(config,'{notifications}','{\"telegram\":false,\"email\":false}') where user_id=$1 and module_id='briefing'",
          [alice],
        );
        assert.equal(
          (
            await service(() =>
              db.query<{ ok: boolean }>(
                "select public.authorize_notification_delivery($1,$2) as ok",
                [delivery.id, delivery.lease_token],
              ),
            )
          ).rows[0]!.ok,
          false,
        );
        assert.equal(
          await finishDelivery(delivery, "suppressed", false, 0, null),
          true,
        );
        assert.equal((await claimDeliveries(2)).length, 0);
      },
    );
    await t.test(
      "non-notifying events stay internal; website alert works without external channels",
      async () => {
        await publish([finding("internal", "internal:one", false)]);
        await consume();
        assert.equal(await count("notification_events"), 0);
        await db.query(
          "update public.module_configs set config=jsonb_set(config,'{notifications}','{\"telegram\":false,\"email\":false}') where user_id=$1 and module_id='briefing'",
          [alice],
        );
        await publish();
        await consume();
        assert.equal(await count("notification_events"), 1);
        assert.equal(await count("notification_deliveries"), 0);
      },
    );
    await t.test(
      "all result, event, receipt, alert and attempt tables enforce owner RLS and restricted writes",
      async () => {
        for (const user of [alice, bob]) {
          await publish([finding()], user);
          await consume();
          for (const row of await claimDeliveries(2))
            await finishDelivery(row, "blocked", false, 0, null);
        }
        const tables = [
          "module_results",
          "domain_events",
          "domain_event_consumptions",
          "domain_event_attempts",
          "notification_event_sources",
          "notification_events",
          "notification_deliveries",
          "notification_delivery_attempts",
        ];
        await as(alice, async () => {
          for (const table of tables) {
            const rows = (
              await db.query<{ user_id: string }>(
                `select * from public.${table}`,
              )
            ).rows;
            assert.ok(rows.length > 0, table);
            assert.ok(
              rows.every((row) => row.user_id === alice),
              table,
            );
            await assert.rejects(
              db.query(`delete from public.${table}`),
              /permission denied/,
            );
          }
          await assert.rejects(
            db.query("select public.claim_domain_consumptions()"),
            /permission denied/,
          );
          await assert.rejects(
            db.query("select public.claim_notification_deliveries()"),
            /permission denied/,
          );
          await assert.rejects(
            db.query("select public.complete_job($1,$2,'succeeded')", [
              randomUUID(),
              randomUUID(),
            ]),
            /permission denied/,
          );
        });
        await withRole(db, "anon", "", async () => {
          await assert.rejects(
            db.query("select * from public.domain_events"),
            /permission denied/,
          );
          await assert.rejects(
            db.query("select public.retry_notification_delivery($1)", [
              randomUUID(),
            ]),
            /permission denied/,
          );
        });
        await service(async () => {
          await assert.rejects(
            db.query("delete from public.notification_events"),
            /permission denied/,
          );
          await assert.rejects(
            db.query("select app_private.finish_job_state($1,$2,$3)", [
              randomUUID(),
              randomUUID(),
              "succeeded",
            ]),
            /permission denied/,
          );
        });
        const n = (
          await db.query<{ id: string }>(
            "select id from public.notification_events where user_id=$1",
            [alice],
          )
        ).rows[0]!.id;
        const e = (
          await db.query<{ id: string }>(
            "select id from public.domain_events where user_id=$1",
            [bob],
          )
        ).rows[0]!.id;
        await assert.rejects(
          db.query(
            "insert into public.notification_event_sources values($1,$2,$3)",
            [alice, n, e],
          ),
          /foreign key constraint/,
        );
        const wrappers = (
          await db.query<{ prosecdef: boolean }>(
            "select prosecdef from pg_proc where pronamespace='public'::regnamespace and proname in ('complete_job','finish_job','finish_domain_consumption','finish_notification_delivery','retry_notification_delivery')",
          )
        ).rows;
        assert.equal(wrappers.length, 5);
        assert.ok(wrappers.every((row) => !row.prosecdef));
      },
    );
  } finally {
    await db.close();
  }
});
