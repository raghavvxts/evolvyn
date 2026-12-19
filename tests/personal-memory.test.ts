import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { createTestDatabase, withRole, alice, bob } from "./helpers/database";
import {
  defaultPreferences,
  evidenceSchema,
  memoryRecordSchema,
  skillClaimSchema,
} from "../src/domains/personal-context/schemas";
const observedAt = () => new Date(Date.now() - 86400000).toISOString();
const assessedAt = () => new Date(Date.now() - 3600000).toISOString();
const reviewDueAt = () => new Date(Date.now() + 30 * 86400000).toISOString();
type Profile = {
  version: number;
  epoch: number;
  career: ReturnType<typeof defaultPreferences>["career"];
  memory_enabled: boolean;
  personalization_enabled: boolean;
};
type Saved = {
  item: {
    id: string;
    version: number;
    assessor?: string;
    verification_status?: string;
  };
  epoch: number;
};
test("personal context PostgreSQL ownership, evidence and lifecycle", async (t) => {
  const db = await createTestDatabase();
  const as = <T>(user: string, fn: () => Promise<T>) =>
    withRole(db, "authenticated", user, fn);
  const profile = async (user = alice) =>
    (
      await as(user, () =>
        db.query<Profile>("select * from public.personal_preferences"),
      )
    ).rows[0]!;
  const patch = async (patch: unknown, user = alice, expected?: number) => {
    const currentVersion = expected ?? (await profile(user))?.version ?? 0;
    return as(
      user,
      async () =>
        (
          await db.query<Profile>(
            "select * from public.update_personal_preferences($1,$2::jsonb,false)",
            [currentVersion, JSON.stringify(patch)],
          )
        ).rows[0]!,
    );
  };
  const save = async (
    collection: string,
    id: string,
    item: unknown,
    version = 0,
    user = alice,
    epoch?: number,
  ) => {
    const currentEpoch = epoch ?? (await profile(user))?.epoch ?? 0;
    return as(
      user,
      async () =>
        (
          await db.query<{ result: Saved }>(
            "select public.save_personal_memory($1,$2,$3,$4,$5::jsonb) as result",
            [collection, id, version, currentEpoch, JSON.stringify(item)],
          )
        ).rows[0]!.result,
    );
  };
  const deleteItem = async (
    collection: string,
    id: string,
    version: number,
    user = alice,
  ) => {
    const epoch = (await profile(user)).epoch;
    return as(user, () =>
      db.query("select public.delete_personal_memory($1,$2,$3,$4)", [
        collection,
        id,
        version,
        epoch,
      ]),
    );
  };
  const exportPage = async (
    collection = "records",
    user = alice,
    limit = 25,
    at: string | null = null,
    id: string | null = null,
    epoch: number | null = null,
  ) =>
    as(
      user,
      async () =>
        (
          await db.query<{
            result: {
              items: Array<Record<string, unknown>>;
              epoch: number;
              preferences: Profile;
            };
          }>("select public.export_personal_memory($1,$2,$3,$4,$5) as result", [
            collection,
            limit,
            at,
            id,
            epoch,
          ])
        ).rows[0]!.result,
    );
  const reading = () =>
    evidenceSchema.parse({
      kind: "reading",
      title: "Read Python documentation",
      skillKey: "python",
      scope: "basic syntax",
      observedAt: observedAt(),
      approved: true,
    });
  const independent = () =>
    evidenceSchema.parse({
      ...reading(),
      kind: "independent_work",
      notes: "Solved an original parsing exercise independently.",
    });
  const record = (evidenceIds: string[] = []) =>
    memoryRecordSchema.parse({
      kind: "learning",
      activity: "reading",
      title: "Python documentation notes",
      details: "Read about comprehensions.",
      occurredAt: observedAt(),
      approved: true,
      evidenceIds,
    });
  const claim = (evidenceId: string) =>
    skillClaimSchema.parse({
      skillKey: "python",
      scope: "basic syntax",
      level: "foundation",
      basis: "demonstrated",
      evidenceId,
      rubric: "Implemented and explained parsing without hints.",
      rubricVersion: "v1",
      assessmentOutcome: "passed",
      assessedAt: assessedAt(),
      reviewDueAt: reviewDueAt(),
      confidence: "medium",
      approved: true,
    });
  try {
    await t.test(
      "default preferences match user values; memory requires explicit enablement",
      async () => {
        const initial = await as(alice, () =>
          db.query("select * from public.personal_preferences"),
        );
        assert.equal(initial.rows.length, 0);
        await assert.rejects(
          save("records", randomUUID(), record(), 0, bob, 0),
          /memory_disabled/,
        );
        const row = await patch({ memory: { enabled: true } });
        assert.deepEqual(row.career, defaultPreferences().career);
        assert.equal(row.memory_enabled, true);
        assert.equal(row.personalization_enabled, false);
        const shopping = (
          await as(alice, () =>
            db.query<{ shopping: unknown }>(
              "select shopping from public.personal_preferences",
            ),
          )
        ).rows[0]!.shopping;
        assert.deepEqual(shopping, defaultPreferences().shopping);
        await patch({ career: { minimumStipend: 250, includeUnpaid: false } });
        await patch({ shopping: { enabledCategories: ["electronics"] } });
        assert.equal((await profile()).career.minimumStipend, 250);
        assert.equal((await profile()).career.includeUnpaid, false);
        await assert.rejects(
          patch({ career: { minimumStipend: -1 } }),
          /invalid_input/,
        );
        await assert.rejects(
          patch({ memory: { enabled: false, personalizationEnabled: true } }),
          /invalid_input/,
        );
        await assert.rejects(
          patch({ career: { includeUnpaid: true } }, alice, 0),
          /version_conflict/,
        );
      },
    );
    await t.test(
      "reading records and evidence do not create or support demonstrated skills",
      async () => {
        const id = randomUUID();
        await save("evidence", id, reading());
        await save("records", randomUUID(), record([id]));
        assert.equal(
          (
            await as(alice, () =>
              db.query("select * from public.personal_skill_claims"),
            )
          ).rows.length,
          0,
        );
        await assert.rejects(
          save("skills", randomUUID(), claim(id)),
          /unsupported_demonstration/,
        );
        await assert.rejects(
          save("evidence", randomUUID(), {
            ...reading(),
            title: "title" + " ".repeat(250),
          }),
          /check constraint/,
        );
        await assert.rejects(
          save("evidence", randomUUID(), {
            ...reading(),
            notes: "x".repeat(20000),
          }),
          /invalid_input/,
        );
        await assert.rejects(
          save("records", randomUUID(), { ...record(), approved: false }),
          /approval_required/,
        );
        await assert.rejects(
          save("evidence", randomUUID(), { ...reading(), user_id: bob }),
          /invalid_input/,
        );
      },
    );
    await t.test(
      "assistance, disputes, mismatched scope and expired evidence block demonstration",
      async () => {
        for (const changes of [
          { kind: "guided_practice" },
          { notes: "" },
          { kind: "project_artifact", url: null },
          { assistance: "ai_assisted" },
          { state: "disputed" },
          { scope: "unrelated topic" },
          { expiresAt: new Date(Date.now() - 1000).toISOString() },
        ]) {
          const id = randomUUID();
          await save(
            "evidence",
            id,
            evidenceSchema.parse({ ...independent(), ...changes }),
          );
          await assert.rejects(
            save("skills", randomUUID(), claim(id)),
            /unsupported_demonstration/,
          );
        }
        const id = randomUUID();
        await save("evidence", id, independent());
        await assert.rejects(
          save("skills", randomUUID(), {
            ...claim(id),
            assessmentOutcome: "needs_work",
          }),
          /check constraint/,
        );
        const saved = await save("skills", randomUUID(), claim(id));
        assert.equal(saved.item.assessor, "user");
        const rows = (
          await as(alice, () =>
            db.query<{ readiness: string }>(
              "select readiness from public.personal_skill_profile",
            ),
          )
        ).rows;
        assert.equal(rows[0]!.readiness, "demonstrated_by_user");
        const self = skillClaimSchema.parse({
          skillKey: "rust",
          scope: "ownership",
          level: "foundation",
          basis: "self_reported",
          confidence: "low",
          approved: true,
        });
        await save("skills", randomUUID(), self);
        assert.equal(
          (
            await as(alice, () =>
              db.query<{ readiness: string }>(
                "select readiness from public.personal_skill_profile where skill_key='rust'",
              ),
            )
          ).rows[0]!.readiness,
          "self_reported",
        );
      },
    );
    await t.test(
      "correction removes dependent claims; stale versions and epochs cannot overwrite it",
      async () => {
        const id = (
          await as(alice, () =>
            db.query<{ id: string }>(
              "select evidence_id as id from public.personal_skill_claims where basis='demonstrated'",
            ),
          )
        ).rows[0]!.id;
        const before = await profile();
        const corrected = await save(
          "evidence",
          id,
          {
            ...independent(),
            notes: "Correction: exercise used a different prompt.",
          },
          1,
        );
        assert.equal(corrected.item.version, 2);
        assert.equal(
          (
            await as(alice, () =>
              db.query(
                "select * from public.personal_skill_claims where basis='demonstrated'",
              ),
            )
          ).rows.length,
          0,
        );
        await assert.rejects(
          save("evidence", id, independent(), 1, alice, before.epoch),
          /profile_changed/,
        );
        await assert.rejects(
          save("evidence", id, independent(), 1),
          /version_conflict/,
        );
        await save("skills", randomUUID(), claim(id));
        await deleteItem("evidence", id, 2);
        assert.equal(
          (
            await as(alice, () =>
              db.query(
                "select * from public.personal_skill_claims where basis='demonstrated'",
              ),
            )
          ).rows.length,
          0,
        );
      },
    );
    await t.test(
      "current readiness becomes stale without rewriting historical assessment",
      async () => {
        const id = randomUUID();
        const expires = new Date(Date.now() + 2000).toISOString();
        await save("evidence", id, {
          ...independent(),
          scope: "collections",
          expiresAt: expires,
        });
        const skill = randomUUID();
        await save("skills", skill, { ...claim(id), scope: "collections" });
        await delay(2100);
        const value = (
          await as(alice, () =>
            db.query<{ basis: string; readiness: string }>(
              "select basis,readiness from public.personal_skill_profile where id=$1",
              [skill],
            ),
          )
        ).rows[0]!;
        assert.equal(value.basis, "demonstrated");
        assert.equal(value.readiness, "needs_reassessment");
      },
    );
    await t.test(
      "RLS isolates every table, view and evidence relation; API roles cannot bypass RPCs",
      async () => {
        await patch({ memory: { enabled: true } }, bob);
        const id = randomUUID();
        await save("evidence", id, independent(), 0, bob);
        await save("records", randomUUID(), record([id]), 0, bob);
        await save("skills", randomUUID(), claim(id), 0, bob);
        await as(alice, async () => {
          for (const table of [
            "personal_preferences",
            "personal_evidence",
            "personal_memory_records",
            "personal_memory_evidence",
            "personal_skill_claims",
            "personal_skill_profile",
          ]) {
            const rows = (
              await db.query<{ user_id: string }>(
                `select * from public.${table}`,
              )
            ).rows;
            assert.ok(rows.every((row) => row.user_id === alice));
          }
          await assert.rejects(
            db.query("update public.personal_preferences set epoch=0"),
            /permission denied/,
          );
          await assert.rejects(
            db.query("delete from public.personal_evidence"),
            /permission denied/,
          );
        });
        await assert.rejects(
          save("records", randomUUID(), record([id])),
          /foreign key constraint/,
        );
        const exported = await exportPage("evidence");
        assert.ok(exported.items.every((row) => row.user_id === alice));
        assert.ok(!exported.items.some((row) => row.id === id));
        await assert.rejects(deleteItem("evidence", id, 1), /version_conflict/);
        for (const role of ["anon", "service_role"] as const)
          await withRole(db, role, "", async () => {
            await assert.rejects(
              db.query("select * from public.personal_evidence"),
              /permission denied/,
            );
            await assert.rejects(
              db.query("select public.export_personal_memory('records')"),
              /permission denied/,
            );
            await assert.rejects(
              db.query("select public.erase_personal_memory(0)"),
              /permission denied/,
            );
          });
        await withRole(db, "authenticated", "", () =>
          assert.rejects(
            db.query("select public.export_personal_memory('records')"),
            /unauthorized/,
          ),
        );
      },
    );
    await t.test(
      "exports paginate consistently and reject changed profiles or unbounded requests",
      async () => {
        await save("records", randomUUID(), record());
        const first = await exportPage("records", alice, 1);
        assert.equal(first.items.length, 2);
        const last = first.items[0]!;
        const second = await exportPage(
          "records",
          alice,
          1,
          String(last.created_at),
          String(last.id),
          first.epoch,
        );
        assert.ok(!second.items.some((row) => row.id === last.id));
        await assert.rejects(
          exportPage(
            "records",
            alice,
            1,
            String(last.created_at),
            String(last.id),
          ),
          /invalid_input/,
        );
        await assert.rejects(
          exportPage("records", alice, 101),
          /invalid_input/,
        );
        await save("records", randomUUID(), record());
        await assert.rejects(
          exportPage(
            "records",
            alice,
            1,
            String(last.created_at),
            String(last.id),
            first.epoch,
          ),
          /profile_changed/,
        );
        const complete = await exportPage();
        assert.ok(
          complete.items.some((row) => Array.isArray(row.evidence_ids)),
        );
      },
    );
    await t.test(
      "deletion removes content and links; revocation fences old retries across re-enable",
      async () => {
        const before = await profile();
        const id = randomUUID();
        await save("records", id, record());
        const deletedEpoch = (await profile()).epoch;
        await deleteItem("records", id, 1);
        await assert.rejects(
          save("records", id, record(), 0, alice, deletedEpoch),
          /profile_changed/,
        );
        await patch({ memory: { enabled: false } });
        await assert.rejects(
          save("records", randomUUID(), record()),
          /memory_disabled/,
        );
        const rows = (await exportPage()).items;
        assert.ok(rows.length > 0);
        const kept = rows[0]!;
        await save(
          "records",
          String(kept.id),
          {
            ...record(),
            title: "Correct retained content while collection is off",
          },
          Number(kept.version),
        );
        await patch({ memory: { enabled: true } });
        await assert.rejects(
          save("records", id, record(), 0, alice, before.epoch),
          /profile_changed/,
        );
        const epoch = (await profile()).epoch;
        await as(alice, () =>
          db.query("select public.erase_personal_memory($1)", [epoch]),
        );
        for (const collection of ["records", "evidence", "skills"])
          assert.equal((await exportPage(collection)).items.length, 0);
        assert.equal((await profile()).memory_enabled, false);
        assert.equal((await profile()).career.minimumStipend, 250);
        assert.ok((await exportPage("records", bob)).items.length > 0);
        await assert.rejects(
          save("records", id, record(), 0, alice, epoch),
          /profile_changed/,
        );
        const logs = (
          await as(alice, () => db.query("select * from public.audit_events"))
        ).rows;
        assert.ok(!JSON.stringify(logs).includes("Correct retained content"));
      },
    );
    await t.test(
      "preference reset clears choices and consent but preserves monotonic control metadata",
      async () => {
        const before = await profile();
        const row = (
          await as(alice, () =>
            db.query<Profile>(
              "select * from public.update_personal_preferences($1,$2,true)",
              [before.version, "{}"],
            ),
          )
        ).rows[0]!;
        assert.deepEqual(row.career, defaultPreferences().career);
        assert.ok(row.epoch > before.epoch);
        assert.ok(row.version > before.version);
        assert.equal(row.memory_enabled, false);
        assert.equal(row.personalization_enabled, false);
      },
    );
    await t.test(
      "new exposed functions are invoker wrappers; RLS and private grants are explicit",
      async () => {
        const functions = (
          await db.query<{ prosecdef: boolean }>(
            "select prosecdef from pg_proc where pronamespace='public'::regnamespace and proname in ('save_personal_memory','delete_personal_memory','erase_personal_memory','export_personal_memory','update_personal_preferences')",
          )
        ).rows;
        assert.equal(functions.length, 5);
        assert.ok(functions.every((row) => !row.prosecdef));
        const tables = (
          await db.query<{ relrowsecurity: boolean }>(
            "select relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r' and relname like 'personal_%'",
          )
        ).rows;
        assert.equal(tables.length, 5);
        assert.ok(tables.every((row) => row.relrowsecurity));
        assert.equal(
          (
            await db.query<{ allowed: boolean }>(
              "select has_function_privilege('anon','app_private.save_personal_memory(text,uuid,integer,integer,jsonb)','EXECUTE') as allowed",
            )
          ).rows[0]!.allowed,
          false,
        );
      },
    );
  } finally {
    await db.close();
  }
});
