import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const alice = "11111111-1111-4111-8111-111111111111";
const bob = "22222222-2222-4222-8222-222222222222";
const config = {
  enabled: true,
  schedule: { intervalMinutes: 5, timeZone: "UTC" },
  notifications: { telegram: false, email: false },
};
test("PostgreSQL migrations, ownership and durable lifecycle", async (t) => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
      $$;
      grant usage on schema auth to anon,authenticated,service_role;
      insert into auth.users values ('${alice}'),('${bob}');
    `);
    for (const file of ["0001_foundation.sql", "0002_auth_and_jobs.sql"])
      await db.exec(
        await readFile(
          new URL(`../supabase/migrations/${file}`, import.meta.url),
          "utf8",
        ),
      );
    async function as<T>(
      role: "anon" | "authenticated" | "service_role",
      user: string,
      action: () => Promise<T>,
    ) {
      await db.exec(`set role ${role}`);
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        user,
      ]);
      try {
        return await action();
      } finally {
        await db.exec("reset role");
        await db.query("select set_config('request.jwt.claim.sub','',false)");
      }
    }
    async function enqueue(key: string, owner = alice) {
      return as(
        "authenticated",
        owner,
        async () =>
          (
            await db.query<{ id: string }>(
              "select public.enqueue_module_job('briefing',$1) as id",
              [key],
            )
          ).rows[0]!.id,
      );
    }
    const claim = () =>
      as(
        "service_role",
        "",
        async () =>
          (
            await db.query<{
              id: string;
              lease_token: string;
              attempts: number;
              config_snapshot: unknown;
              effect_key: string;
            }>("select * from public.claim_jobs(1,60)")
          ).rows[0]!,
      );
    const finish = (id: string, token: string, outcome: string) =>
      as(
        "service_role",
        "",
        async () =>
          (
            await db.query<{ ok: boolean }>(
              "select public.finish_job($1,$2,$3) as ok",
              [id, token, outcome],
            )
          ).rows[0]!.ok,
      );
    await t.test(
      "valid config RPC, tenant RLS and direct-write denial",
      async () => {
        for (const user of [alice, bob])
          await as("authenticated", user, () =>
            db.query("select public.save_module_config('briefing',$1::jsonb)", [
              JSON.stringify(config),
            ]),
          );
        await as("authenticated", alice, async () => {
          assert.equal(
            (await db.query("select * from public.module_configs")).rows.length,
            1,
          );
          await assert.rejects(
            db.query("update public.module_configs set enabled=false"),
            /permission denied/,
          );
          await assert.rejects(
            db.query("select public.claim_jobs()"),
            /permission denied/,
          );
          await assert.rejects(
            db.query("select public.save_module_config('briefing',$1::jsonb)", [
              JSON.stringify({ ...config, secret: "bad" }),
            ]),
            /invalid_config/,
          );
          await assert.rejects(
            db.query("select public.save_module_config('briefing',$1::jsonb)", [
              JSON.stringify({
                ...config,
                schedule: { intervalMinutes: 0, timeZone: "UTC" },
              }),
            ]),
            /invalid_schedule/,
          );
        });
        await as("anon", "", async () => {
          await assert.rejects(
            db.query("select * from public.jobs"),
            /permission denied/,
          );
          await assert.rejects(
            db.query("select public.enqueue_module_job('briefing','x')"),
            /permission denied/,
          );
        });
      },
    );
    await t.test(
      "idempotent enqueue, snapshot and cross-owner isolation",
      async () => {
        const id = await enqueue("same");
        assert.equal(await enqueue("same"), id);
        const other = await enqueue("same", bob);
        assert.notEqual(other, id);
        await as("authenticated", bob, async () => {
          assert.equal(
            (await db.query("select * from public.jobs where id=$1", [id])).rows
              .length,
            0,
          );
          await assert.rejects(
            db.query("select public.retry_module_job($1)", [id]),
            /job_not_found/,
          );
          await assert.rejects(
            db.query(
              "insert into public.jobs(user_id,module_id,idempotency_key,effect_key) values($1,$2,$3,$4)",
              [bob, "briefing", "bad", "bad"],
            ),
            /permission denied/,
          );
        });
        await as("authenticated", alice, () =>
          db.query("select public.save_module_config('briefing',$1::jsonb)", [
            JSON.stringify({
              ...config,
              notifications: { telegram: true, email: false },
            }),
          ]),
        );
        const row = (
          await db.query<{ config_snapshot: typeof config }>(
            "select config_snapshot from public.jobs where id=$1",
            [id],
          )
        ).rows[0]!;
        assert.equal(row.config_snapshot.notifications.telegram, false);
        await db.exec("delete from public.jobs");
      },
    );
    await t.test(
      "scheduler deduplicates due slots and skips missed intervals",
      async () => {
        const first = await as("service_role", "", () =>
          db.query<{ count: number }>(
            "select public.enqueue_due_jobs(50) as count",
          ),
        );
        assert.equal(first.rows[0]!.count, 2);
        assert.equal(
          (
            await as("service_role", "", () =>
              db.query<{ count: number }>(
                "select public.enqueue_due_jobs(50) as count",
              ),
            )
          ).rows[0]!.count,
          0,
        );
        assert.equal(
          (await db.query("select * from public.jobs")).rows.length,
          2,
        );
        assert.equal(
          (
            await db.query(
              "select * from public.module_configs where next_run_at > now()",
            )
          ).rows.length,
          2,
        );
        await db.exec("delete from public.jobs");
      },
    );
    await t.test(
      "claim exclusivity, lease fencing, exponential retry and dead letters",
      async () => {
        const id = await enqueue("retry");
        await db.query("update public.jobs set max_attempts=2 where id=$1", [
          id,
        ]);
        const first = await claim();
        assert.equal(first.id, id);
        assert.equal(first.attempts, 1);
        assert.equal(await claim(), undefined);
        assert.equal(await finish(id, bob, "succeeded"), false);
        assert.equal(await finish(id, first.lease_token, "failed"), true);
        assert.equal(
          (
            await db.query<{ status: string }>(
              "select status from public.jobs where id=$1",
              [id],
            )
          ).rows[0]!.status,
          "queued",
        );
        assert.equal(await claim(), undefined);
        await db.query(
          "update public.jobs set available_at=now()-interval '1 second' where id=$1",
          [id],
        );
        const second = await claim();
        assert.equal(second.attempts, 2);
        assert.notEqual(second.lease_token, first.lease_token);
        assert.equal(await finish(id, first.lease_token, "succeeded"), false);
        assert.equal(await finish(id, second.lease_token, "failed"), true);
        assert.equal(
          (
            await db.query<{ status: string }>(
              "select status from public.jobs where id=$1",
              [id],
            )
          ).rows[0]!.status,
          "dead",
        );
        assert.equal(
          (
            await db.query("select * from public.executions where job_id=$1", [
              id,
            ])
          ).rows.length,
          2,
        );
        const retry = await as(
          "authenticated",
          alice,
          async () =>
            (
              await db.query<{ id: string }>(
                "select public.retry_module_job($1) as id",
                [id],
              )
            ).rows[0]!.id,
        );
        assert.notEqual(retry, id);
        assert.equal(
          await as(
            "authenticated",
            alice,
            async () =>
              (
                await db.query<{ id: string }>(
                  "select public.retry_module_job($1) as id",
                  [id],
                )
              ).rows[0]!.id,
          ),
          retry,
        );
        const keys = await db.query<{ effect_key: string }>(
          "select effect_key from public.jobs where id in ($1,$2)",
          [id, retry],
        );
        assert.equal(keys.rows[0]!.effect_key, keys.rows[1]!.effect_key);
        await db.exec("delete from public.jobs");
      },
    );
    await t.test(
      "expired lease recovery rejects stale completion and closes history",
      async () => {
        const id = await enqueue("expired");
        const job = await claim();
        await db.query(
          "update public.jobs set lease_expires_at=now()-interval '1 second' where id=$1",
          [id],
        );
        assert.equal(await finish(id, job.lease_token, "succeeded"), false);
        assert.equal(
          (
            await as("service_role", "", () =>
              db.query<{ count: number }>(
                "select public.reap_expired_jobs(50) as count",
              ),
            )
          ).rows[0]!.count,
          1,
        );
        const execution = (
          await db.query<{ status: string; error_code: string }>(
            "select * from public.executions where job_id=$1",
            [id],
          )
        ).rows[0]!;
        assert.equal(execution.status, "timed_out");
        assert.equal(execution.error_code, "lease_expired");
        assert.equal(
          (
            await as("service_role", "", () =>
              db.query<{ count: number }>(
                "select public.reap_expired_jobs(50) as count",
              ),
            )
          ).rows[0]!.count,
          0,
        );
        await db.exec("delete from public.jobs");
      },
    );
    await t.test(
      "unconfigured integration is blocked; disable cancels pending work",
      async () => {
        const id = await enqueue("setup");
        const job = await claim();
        assert.equal(await finish(id, job.lease_token, "setup_required"), true);
        assert.equal(
          (
            await db.query<{ status: string }>(
              "select status from public.jobs where id=$1",
              [id],
            )
          ).rows[0]!.status,
          "blocked",
        );
        const pending = await enqueue("disabled");
        await as("authenticated", alice, () =>
          db.query("select public.save_module_config('briefing',$1::jsonb)", [
            JSON.stringify({ ...config, enabled: false }),
          ]),
        );
        assert.equal(
          (
            await db.query<{ status: string }>(
              "select status from public.jobs where id=$1",
              [pending],
            )
          ).rows[0]!.status,
          "cancelled",
        );
        await assert.rejects(enqueue("no"), /module_disabled/);
        await db.exec("delete from public.jobs");
      },
    );
    await t.test("database retry delay is exponential and capped", async () => {
      for (const [attempt, low, high] of [
        [1, 0.5, 1],
        [2, 1, 2],
        [100, 1800, 3600],
      ]) {
        const value = (
          await db.query<{ seconds: number }>(
            "select extract(epoch from public.job_retry_delay($1))::float8 as seconds",
            [attempt],
          )
        ).rows[0]!.seconds;
        assert.ok(value >= low! && value <= high!);
      }
    });
    await t.test(
      "rate limit is durable, bounded and inaccessible to ordinary users",
      async () => {
        await as("service_role", "", async () => {
          for (const expected of [true, true, false, false]) {
            const value = await db.query<{ ok: boolean }>(
              "select public.consume_api_rate_limit('test',2,60) as ok",
            );
            assert.equal(value.rows[0]!.ok, expected);
          }
        });
        await as("authenticated", alice, () =>
          assert.rejects(
            db.query("select public.consume_api_rate_limit('test',2,60)"),
            /permission denied/,
          ),
        );
      },
    );
  } finally {
    await db.close();
  }
});
