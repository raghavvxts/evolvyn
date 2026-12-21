import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, chmod, symlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hostedTargetConfig } from "../src/verification/target";
import {
  authFixtureSchema,
  loadAuthFixtures,
} from "../src/verification/fixtures";
import {
  validateClaimOverlap,
  validateVersionOverlap,
  validateLeaseOverlap,
  validateDisableOverlap,
} from "../src/verification/concurrency";
const ids = [
  "11111111-1111-4111-8111-111111111111",
  "22222222-2222-4222-8222-222222222222",
];
const fixtures = ids.map((id) => ({
  id,
  email: `lifeos-auth-${id}@example.invalid`,
  password: "fixture-only-unusable-credential-123456789",
}));
test("hosted Auth target needs disposable reference and publishable key, not an admin credential", () => {
  const ref = "a".repeat(20);
  const env = {
    HOSTED_VERIFY_PROJECT_REF: ref,
    HOSTED_VERIFY_DISPOSABLE: "true",
    SUPABASE_URL: `https://${ref}.supabase.co`,
    SUPABASE_PUBLISHABLE_KEY: "fixture-public",
  };
  assert.equal(hostedTargetConfig(env).ref, ref);
  for (const patch of [
    { HOSTED_VERIFY_DISPOSABLE: "false" },
    { SUPABASE_URL: `https://${ref}.supabase.co/` },
    { SUPABASE_PUBLISHABLE_KEY: "" },
  ])
    assert.throws(
      () => hostedTargetConfig({ ...env, ...patch }),
      /hosted_configuration_required/,
    );
  assert.equal(authFixtureSchema.safeParse(fixtures).success, true);
  assert.equal(
    authFixtureSchema.safeParse([
      { ...fixtures[0], email: "person@example.com" },
      fixtures[1],
    ]).success,
    false,
  );
  assert.equal(
    authFixtureSchema.safeParse([fixtures[0], fixtures[0]]).success,
    false,
  );
  assert.equal(
    authFixtureSchema.safeParse([
      { ...fixtures[0], adminKey: "no" },
      fixtures[1],
    ]).success,
    false,
  );
});
test("fixture file rejects shared permissions, symlinks and oversized input", async () => {
  const dir = await mkdtemp(join(tmpdir(), "lifeos-fixture-test-"));
  const path = join(dir, "fixtures.json");
  try {
    await writeFile(path, JSON.stringify(fixtures), { mode: 0o600 });
    assert.deepEqual(await loadAuthFixtures(path), fixtures);
    await chmod(path, 0o644);
    await assert.rejects(
      loadAuthFixtures(path),
      /hosted_fixture_file_permissions/,
    );
    await chmod(path, 0o600);
    const link = join(dir, "linked.json");
    await symlink(path, link);
    await assert.rejects(
      loadAuthFixtures(link),
      /hosted_fixture_file_permissions/,
    );
    await writeFile(path, "x".repeat(8193));
    await assert.rejects(
      loadAuthFixtures(path),
      /hosted_fixture_file_permissions/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("concurrent proof requires observed distinct sessions and exclusive jobs", () => {
  const a = {
    scenario: "skip_locked_a",
    pid: 11,
    jobId: ids[0],
    rolledBack: true,
  };
  const b = {
    scenario: "skip_locked_b",
    pid: 12,
    peerPid: 11,
    jobId: ids[1],
    overlapObserved: true,
    rolledBack: true,
  };
  assert.equal(validateClaimOverlap(a, b).distinctJobs, true);
  for (const patch of [
    { pid: 11 },
    { peerPid: 13 },
    { jobId: ids[0] },
    { overlapObserved: false },
  ])
    assert.throws(() => validateClaimOverlap(a, { ...b, ...patch }));
});
test("concurrent version, lease and disable reports cannot hide missing waits or accepted stale work", () => {
  const a = { scenario: "version_a", pid: 11, committedVersion: 3 };
  const b = {
    scenario: "version_b",
    pid: 12,
    peerPid: 11,
    waitMs: 500,
    staleWriteRejected: true,
  };
  assert.equal(validateVersionOverlap(a, b).staleWriteRejected, true);
  assert.throws(() => validateVersionOverlap(a, { ...b, waitMs: 0 }));
  const leaseA = {
    scenario: "lease_a",
    pid: 11,
    jobId: ids[0],
    staleCompletionRejected: true,
    effects: 0,
  };
  const leaseB = {
    scenario: "lease_b",
    pid: 12,
    peerPid: 11,
    jobId: ids[0],
    replacementClaimed: true,
  };
  assert.equal(validateLeaseOverlap(leaseA, leaseB).effects, 0);
  assert.throws(() =>
    validateLeaseOverlap(leaseA, { ...leaseB, jobId: ids[1] }),
  );
  assert.throws(() => validateLeaseOverlap({ ...leaseA, effects: 1 }, leaseB));
  const disableA = {
    scenario: "disable_a",
    pid: 11,
    jobId: ids[0],
    cancelled: true,
    effects: 0,
  };
  const disableB = {
    scenario: "disable_b",
    pid: 12,
    peerPid: 11,
    disabled: true,
  };
  assert.equal(validateDisableOverlap(disableA, disableB).cancelled, true);
  assert.throws(() =>
    validateDisableOverlap(disableA, { ...disableB, pid: 11 }),
  );
});
