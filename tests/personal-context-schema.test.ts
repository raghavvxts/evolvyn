import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultPreferences,
  evidenceSchema,
  memoryRecordSchema,
  preferencesPatchSchema,
  skillClaimSchema,
  writeSchemas,
} from "../src/domains/personal-context/schemas";
import { databaseError } from "../src/server/http";
test("preference patches preserve zero stipend, unpaid inclusion and independent defaults", () => {
  assert.equal(defaultPreferences().career.minimumStipend, 0);
  assert.equal(defaultPreferences().career.includeUnpaid, true);
  assert.equal(defaultPreferences().shopping.enabledCategories.length, 7);
  assert.notEqual(defaultPreferences().career, defaultPreferences().career);
  assert.deepEqual(
    preferencesPatchSchema.parse({
      expectedVersion: 0,
      preferences: { career: { minimumStipend: 0, includeUnpaid: true } },
    }).preferences.career,
    { minimumStipend: 0, includeUnpaid: true },
  );
  for (const career of [
    { minimumStipend: -1 },
    { workArrangements: ["remote", "remote"] },
    { unknown: true },
  ])
    assert.throws(() =>
      preferencesPatchSchema.parse({
        expectedVersion: 0,
        preferences: { career },
      }),
    );
});
test("manual records require approval and cannot include owner or proficiency fields", () => {
  const record = {
    kind: "learning",
    activity: "reading",
    title: "Read a Python chapter",
    occurredAt: "2026-12-19T12:00:00Z",
    approved: true,
  };
  assert.equal(memoryRecordSchema.parse(record).activity, "reading");
  for (const extra of [
    { approved: false },
    { basis: "demonstrated" },
    { userId: "other-user" },
  ])
    assert.throws(() => memoryRecordSchema.parse({ ...record, ...extra }));
  assert.throws(() =>
    writeSchemas.records.parse({ expectedVersion: 0, item: record }),
  );
});
test("evidence URLs are stored only with HTTPS and without credentials", () => {
  const value = {
    kind: "reading",
    title: "Documentation",
    observedAt: "2026-12-19T12:00:00Z",
    approved: true,
  };
  assert.equal(
    evidenceSchema.parse({ ...value, url: "https://docs.python.org/3/" }).kind,
    "reading",
  );
  assert.equal(
    evidenceSchema.parse({ ...value, url: "HTTPS://EXAMPLE.COM" }).url,
    "https://example.com/",
  );
  for (const url of [
    "javascript:alert(1)",
    "http://example.com",
    "https://user:password@example.com",
  ])
    assert.throws(() => evidenceSchema.parse({ ...value, url }));
  assert.throws(() =>
    evidenceSchema.parse({ ...value, expiresAt: "2026-12-18T12:00:00Z" }),
  );
});
test("demonstration requires assessment metadata; self-report remains labeled", () => {
  const claim = {
    skillKey: "python",
    scope: "basic syntax",
    level: "foundation",
    basis: "self_reported",
    confidence: "low",
    approved: true,
  };
  assert.equal(skillClaimSchema.parse(claim).basis, "self_reported");
  assert.throws(() =>
    skillClaimSchema.parse({ ...claim, basis: "demonstrated" }),
  );
  assert.throws(() =>
    skillClaimSchema.parse({ ...claim, assessor: "external_verified" }),
  );
});
test("database errors expose safe conflicts and validation codes, never constraint details", () => {
  for (const message of [
    "version_conflict",
    "profile_changed",
    "memory_disabled",
  ])
    assert.throws(() => databaseError({ message }), {
      status: 409,
      code: message,
    });
  assert.throws(
    () =>
      databaseError({
        message: "private key and relation details",
        code: "23503",
      }),
    { status: 400, code: "invalid_reference" },
  );
  assert.throws(
    () => databaseError({ message: "raw SQL data", code: "23514" }),
    { status: 400, code: "invalid_input" },
  );
});
