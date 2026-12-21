import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createTestDatabase, alice, bob } from "./helpers/database";
import {
  validateConsumer,
  validateConsumerLease,
  validateDigest,
  validateDigestPolicy,
  validateMemoryCorrection,
  validateMemoryErase,
} from "../src/verification/domain-proofs";
import { verifyHostedDomains } from "../src/verification/domain-races";
test("domain fixture setup uses real RPCs and separates reading from demonstrated evidence", async () => {
  const db = await createTestDatabase();
  try {
    await db.exec("delete from auth.users");
    const sql = (
      await readFile(
        new URL(
          "../supabase/verification/domain-races/setup.sql",
          import.meta.url,
        ),
        "utf8",
      )
    )
      .replaceAll("__FIXTURE_A__", alice)
      .replaceAll("__FIXTURE_B__", bob);
    const rows = await db.exec(sql);
    const report = rows.at(-1)!.rows[0]!.verification as {
      consumers: number;
      readingClaims: number;
    };
    assert.equal(report.consumers, 3);
    assert.equal(report.readingClaims, 0);
    assert.deepEqual(
      (
        await db.query<{ event_key: string }>(
          "select event_key from public.domain_events order by event_key",
        )
      ).rows.map((r) => r.event_key),
      ["consumer-a", "consumer-b", "consumer-stale"],
    );
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select count(*)::integer as n from public.personal_skill_claims s join public.personal_evidence e on e.user_id=s.user_id and e.id=s.evidence_id where e.kind='reading'",
        )
      ).rows[0]!.n,
      0,
    );
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select count(*)::integer as n from public.personal_skill_claims",
        )
      ).rows[0]!.n,
      1,
    );
    await db.exec(`select set_config('request.jwt.claim.role','service_role',false);
      select public.finish_domain_consumption(id,lease_token,true) from public.domain_event_consumptions limit 1`);
    await db.exec(
      "create table auth.refresh_tokens(user_id text); create table auth.sessions(user_id uuid); create table auth.identities(user_id uuid)",
    );
    const cleanup = (
      await readFile(
        new URL(
          "../supabase/verification/concurrency/cleanup.sql",
          import.meta.url,
        ),
        "utf8",
      )
    )
      .replaceAll("__FIXTURE_A__", alice)
      .replaceAll("__FIXTURE_B__", bob);
    const cleaned = await db.exec(cleanup);
    const counts = cleaned.at(-1)!.rows[0]!.verification as Record<
      string,
      unknown
    >;
    assert.equal(counts.scenario, "cleanup");
    for (const [key, value] of Object.entries(counts))
      if (key !== "scenario") assert.equal(value, 0, key);
  } finally {
    await db.close();
  }
});
const id = "11111111-1111-4111-8111-111111111111";
test("consumer proof rejects duplicate alerts, unmatched correlation IDs and stale acceptance", () => {
  const a = {
    scenario: "consumer_a",
    pid: 1,
    notificationId: id,
    completed: true,
  };
  const b = {
    scenario: "consumer_b",
    pid: 2,
    peerPid: 1,
    notificationId: id,
    waitMs: 500,
    alerts: 1,
    sources: 2,
    deliveries: 1,
    completedReceipts: 2,
  };
  assert.equal(validateConsumer(a, b).alerts, 1);
  for (const patch of [
    { pid: 1 },
    { waitMs: 0 },
    { alerts: 2 },
    { deliveries: 2 },
    { notificationId: "22222222-2222-4222-8222-222222222222" },
  ])
    assert.throws(() => validateConsumer(a, { ...b, ...patch }));
  const sa = {
    scenario: "consumer_stale_a",
    pid: 1,
    staleRejected: true,
    sourceCount: 1,
  };
  const sb = {
    scenario: "consumer_stale_b",
    pid: 2,
    peerPid: 1,
    replacementCompleted: true,
    attempts: 2,
  };
  assert.equal(validateConsumerLease(sa, sb).staleRejected, true);
  assert.throws(() =>
    validateConsumerLease({ ...sa, staleRejected: false }, sb),
  );
});
test("digest proof requires exclusivity and current policy without changing frozen content", () => {
  const a = { scenario: "digest_a", pid: 1, digestId: id, claimed: true };
  const b = {
    scenario: "digest_b",
    pid: 2,
    peerPid: 1,
    overlapObserved: true,
    claimedCount: 0,
  };
  assert.equal(validateDigest(a, b).claimedEnvelopes, 1);
  assert.throws(() => validateDigest(a, { ...b, claimedCount: 1 }));
  const pa = {
    scenario: "digest_policy_a",
    pid: 1,
    suppressed: true,
    payloadUnchanged: true,
    sendAttempts: 0,
  };
  const pb = {
    scenario: "digest_policy_b",
    pid: 2,
    peerPid: 1,
    disabled: true,
  };
  assert.equal(validateDigestPolicy(pa, pb).sendAttempts, 0);
  assert.throws(() =>
    validateDigestPolicy({ ...pa, payloadUnchanged: false }, pb),
  );
  assert.throws(() => validateDigestPolicy({ ...pa, sendAttempts: 1 }, pb));
});
test("memory proof requires invalidation, erase fencing and retained preference/control state", () => {
  const a = { scenario: "memory_correct_a", pid: 1, epoch: 6, claims: 0 };
  const b = {
    scenario: "memory_correct_b",
    pid: 2,
    peerPid: 1,
    waitMs: 500,
    staleRejected: true,
    claims: 0,
    readingRecords: 1,
  };
  assert.equal(validateMemoryCorrection(a, b).claims, 0);
  assert.throws(() => validateMemoryCorrection(a, { ...b, claims: 1 }));
  const ea = { scenario: "memory_erase_a", pid: 1, epoch: 7, erased: true };
  const eb = {
    scenario: "memory_erase_b",
    pid: 2,
    peerPid: 1,
    waitMs: 500,
    epoch: 7,
    staleRejected: true,
    records: 0,
    evidence: 0,
    claims: 0,
    collectionDisabled: true,
    preferencesPreserved: true,
  };
  assert.equal(validateMemoryErase(ea, eb).records, 0);
  for (const patch of [
    { epoch: 0 },
    { epoch: 6 },
    { records: 1 },
    { collectionDisabled: false },
    { preferencesPreserved: false },
  ])
    assert.throws(() => validateMemoryErase(ea, { ...eb, ...patch }));
});
test("domain suite always attempts cleanup and never hides cleanup failure", async () => {
  let cleaned = false;
  const fields = [
    "fixtureUsers",
    "users",
    "jobs",
    "sessions",
    "refreshTokens",
    "identities",
    "preferences",
    "auditEvents",
    "rateLimits",
    "executions",
    "results",
    "domainEvents",
    "consumers",
    "consumerAttempts",
    "notifications",
    "deliveries",
    "deliveryAttempts",
    "sources",
    "digests",
    "digestItems",
    "personalProfiles",
    "records",
    "evidence",
    "links",
    "claims",
    "configs",
  ];
  const cleanup = {
    scenario: "cleanup",
    ...Object.fromEntries(fields.map((k) => [k, 0])),
  };
  await assert.rejects(
    verifyHostedDomains(
      async (name) => {
        if (name === "cleanup") {
          cleaned = true;
          return cleanup;
        }
        throw new Error("private upstream text");
      },
      () => {},
    ),
    /hosted_domain_failed:setup/,
  );
  assert.equal(cleaned, true);
  await assert.rejects(
    verifyHostedDomains(
      async () => {
        throw new Error("private details");
      },
      () => {},
    ),
    /hosted_domain_cleanup_failed/,
  );
});
