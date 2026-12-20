import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createTestDatabase } from "./helpers/database";
test("rollback-only hosted role suite checks populated owner tables and leaves no fixture effects", async () => {
  const db = await createTestDatabase();
  try {
    const result = await db.exec(
      await readFile(
        new URL("../supabase/verification/roles.sql", import.meta.url),
        "utf8",
      ),
    );
    const report = result.at(-1)!.rows[0]!.verification as {
      status: string;
      ownerTables: number;
      permissionDenials: number;
      fixturesRolledBack: boolean;
    };
    assert.equal(report.status, "passed");
    assert.equal(report.ownerTables, 22);
    assert.equal(report.permissionDenials, 14);
    assert.equal(report.fixturesRolledBack, true);
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select count(*)::integer as n from public.jobs",
        )
      ).rows[0]!.n,
      0,
    );
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select count(*)::integer as n from auth.users",
        )
      ).rows[0]!.n,
      2,
    );
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select count(*)::integer as n from public.personal_memory_records",
        )
      ).rows[0]!.n,
      0,
    );
  } finally {
    await db.close();
  }
});
