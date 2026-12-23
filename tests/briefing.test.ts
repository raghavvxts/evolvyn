import type { SupabaseClient } from "@supabase/supabase-js";
import { createBriefingHandler } from "../src/modules/briefing/handler";
import {
  processNextJob,
  createModuleExecutor,
  type ClaimedJob,
} from "../src/jobs/worker";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  briefingItemSchema,
  buildBriefing,
  type ItemRow,
} from "../src/modules/briefing/model";
import { executionEffectsSchema } from "../src/core/events";
import { createTestDatabase, withRole, alice, bob } from "./helpers/database";
const item = briefingItemSchema.parse({
  title: "Build something useful",
  kind: "priority",
  priority: "high",
  dueAt: null,
});
test("briefing separates completion, ranks urgency deterministically and bounds stored content", () => {
  const now = new Date("2026-12-21T09:00:00Z");
  const row = (id: string, changes: Partial<typeof item>): ItemRow => ({
    id,
    updated_at: now.toISOString(),
    settings: { ...item, ...changes },
  });
  const result = buildBriefing(
    [
      row("b", { title: "Normal", priority: "normal" }),
      row("a", { title: "Overdue", dueAt: "2026-12-20T09:00:00Z" }),
      row("c", { done: true }),
      row("d", { notes: "private context" }),
    ],
    now,
  );
  assert.equal(result.data.openItems, 3);
  assert.equal(result.data.overdue, 1);
  assert.equal(result.data.items[0]!.title, "Overdue");
  assert.ok(!JSON.stringify(result.data).includes("private context"));
  executionEffectsSchema.parse({ data: result.data });
  const bounded = buildBriefing(
    Array.from({ length: 100 }, (_, i) =>
      row(String(i), { title: "x".repeat(120) }),
    ),
    now,
  );
  assert.equal(bounded.data.items.length, 10);
  assert.equal(bounded.data.bounded, true);
  executionEffectsSchema.parse({ data: bounded.data });
  assert.match(buildBriefing([], now).summary, /Add a priority/);
  assert.throws(() => briefingItemSchema.parse({ ...item, userId: alice }));
  assert.throws(() => briefingItemSchema.parse({ ...item, dueAt: "tomorrow" }));
});
test("briefing resources enforce owner CRUD, stale-write protection and fenced durable result persistence", async () => {
  const db = await createTestDatabase();
  const owner = <T>(id: string, fn: () => Promise<T>) =>
    withRole(db, "authenticated", id, fn);
  const service = <T>(fn: () => Promise<T>) =>
    withRole(db, "service_role", "", fn);
  try {
    for (const id of [alice, bob])
      await owner(id, () =>
        db.query("select public.save_module_config($1,$2::jsonb)", [
          "briefing",
          JSON.stringify({
            enabled: true,
            notifications: { email: false, telegram: false },
          }),
        ]),
      );
    const id = randomUUID();
    await owner(alice, () =>
      db.query(
        "insert into public.resources(id,user_id,module_id,source,external_id,settings) values($1::uuid,$2,'briefing','manual-briefing',$1::text,$3::jsonb)",
        [id, alice, JSON.stringify(item)],
      ),
    );
    assert.equal(
      (await owner(bob, () => db.query("select * from public.resources"))).rows
        .length,
      0,
    );
    assert.equal(
      (
        await owner(bob, () =>
          db.query(
            "update public.resources set settings=$1::jsonb where id=$2 returning id",
            [JSON.stringify({ ...item, done: true }), id],
          ),
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (
        await owner(bob, () =>
          db.query("delete from public.resources where id=$1 returning id", [
            id,
          ]),
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      owner(bob, () =>
        db.query(
          "insert into public.resources(user_id,module_id,source,external_id) values($1,'briefing','manual-briefing','forged')",
          [alice],
        ),
      ),
    );
    const rows = (
      await owner(alice, () =>
        db.query<ItemRow>(
          "select id,settings,updated_at::text from public.resources",
        ),
      )
    ).rows;
    const before = rows[0]!.updated_at;
    await owner(alice, () =>
      db.query(
        "update public.resources set settings=$1::jsonb where id=$2 and updated_at=$3::timestamptz",
        [JSON.stringify({ ...item, notes: "updated" }), id, before],
      ),
    );
    const stale = await owner(alice, () =>
      db.query(
        "update public.resources set settings=$1::jsonb where id=$2 and updated_at=$3::timestamptz returning id",
        [JSON.stringify({ ...item, done: true }), id, before],
      ),
    );
    assert.equal(stale.rows.length, 0);
    await owner(alice, () =>
      db.query("select public.enqueue_module_job('briefing',$1)", [
        randomUUID(),
      ]),
    );
    const job = (
      await service(() =>
        db.query<ClaimedJob>("select * from public.claim_jobs(1,60)"),
      )
    ).rows[0]!;
    const filters: Record<string, string> = {};
    const query = {
      select: () => query,
      eq: (key: string, value: string) => {
        filters[key] = value;
        return query;
      },
      order: () => query,
      limit: (count: number) => {
        assert.equal(count, 100);
        return query;
      },
      abortSignal: async (signal: AbortSignal) => {
        assert.equal(signal.aborted, false);
        assert.deepEqual(filters, {
          user_id: alice,
          module_id: "briefing",
          source: "manual-briefing",
          "settings->>done": "false",
        });
        return { data: rows, error: null };
      },
    };
    const client = {
      from: (table: string) => {
        assert.equal(table, "resources");
        return query;
      },
    } as unknown as SupabaseClient;
    const outcome = await processNextJob(
      {
        claim: async () => job,
        isEnabled: async () => true,
        complete: async (current, completion) => {
          assert.equal(completion.outcome, "succeeded");
          const complete = await service(() =>
            db.query<{ ok: boolean }>(
              "select public.complete_job($1,$2,'succeeded',$3,null,$4::jsonb,$5::jsonb) as ok",
              [
                current.id,
                current.lease_token,
                completion.summary,
                JSON.stringify(completion.data),
                JSON.stringify(completion.events),
              ],
            ),
          );
          return complete.rows[0]!.ok;
        },
      },
      createModuleExecutor(
        new Map([["briefing", createBriefingHandler(client)]]),
      ),
    );
    assert.equal(outcome, "completed");
    assert.equal(
      (await service(() => db.query("select * from public.domain_events"))).rows
        .length,
      1,
    );

    assert.equal(
      (
        await owner(alice, () =>
          db.query("select * from public.module_results"),
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (await owner(bob, () => db.query("select * from public.module_results")))
        .rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});
