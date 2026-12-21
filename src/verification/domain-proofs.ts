import assert from "node:assert/strict";
import { z } from "zod";
const pid = z.number().int().positive();
function pair(a: unknown, b: unknown, scenario: string, wait = false) {
  const first = z
    .object({ scenario: z.literal(`${scenario}_a`), pid })
    .parse(a);
  const second = z
    .object({
      scenario: z.literal(`${scenario}_b`),
      pid,
      peerPid: pid,
      waitMs: wait ? z.number().min(100) : z.number().optional(),
    })
    .parse(b);
  assert.notEqual(first.pid, second.pid, "distinct_backend_required");
  assert.equal(second.peerPid, first.pid, "peer_backend_mismatch");
  return {
    backendPids: [first.pid, second.pid],
    ...(wait ? { lockWaitMs: second.waitMs } : {}),
  };
}
export function validateConsumer(a: unknown, b: unknown) {
  const proof = pair(a, b, "consumer", true);
  const first = z
    .object({ notificationId: z.uuid(), completed: z.literal(true) })
    .parse(a);
  const second = z
    .object({
      notificationId: z.uuid(),
      alerts: z.literal(1),
      sources: z.literal(2),
      deliveries: z.literal(1),
      completedReceipts: z.literal(2),
    })
    .parse(b);
  assert.equal(
    first.notificationId,
    second.notificationId,
    "correlation_not_consolidated",
  );
  return {
    scenario: "consumer_consolidation",
    ...proof,
    alerts: 1,
    sources: 2,
    deliveries: 1,
  };
}
export function validateConsumerLease(a: unknown, b: unknown) {
  const proof = pair(a, b, "consumer_stale");
  z.object({ staleRejected: z.literal(true), sourceCount: z.literal(1) }).parse(
    a,
  );
  z.object({
    replacementCompleted: z.literal(true),
    attempts: z.literal(2),
  }).parse(b);
  return {
    scenario: "consumer_lease_replacement",
    ...proof,
    staleRejected: true,
    sourceCount: 1,
  };
}
export function validateDigest(a: unknown, b: unknown) {
  const proof = pair(a, b, "digest");
  z.object({ digestId: z.uuid(), claimed: z.literal(true) }).parse(a);
  z.object({
    overlapObserved: z.literal(true),
    claimedCount: z.literal(0),
  }).parse(b);
  return {
    scenario: "digest_claim_exclusivity",
    ...proof,
    claimedEnvelopes: 1,
  };
}
export function validateDigestPolicy(a: unknown, b: unknown) {
  const proof = pair(a, b, "digest_policy");
  z.object({
    suppressed: z.literal(true),
    payloadUnchanged: z.literal(true),
    sendAttempts: z.literal(0),
  }).parse(a);
  z.object({ disabled: z.literal(true) }).parse(b);
  return {
    scenario: "digest_policy_revocation",
    ...proof,
    suppressed: true,
    payloadUnchanged: true,
    sendAttempts: 0,
  };
}
export function validateMemoryCorrection(a: unknown, b: unknown) {
  const proof = pair(a, b, "memory_correct", true);
  z.object({ epoch: z.number().int().positive(), claims: z.literal(0) }).parse(
    a,
  );
  z.object({
    staleRejected: z.literal(true),
    claims: z.literal(0),
    readingRecords: z.literal(1),
  }).parse(b);
  return {
    scenario: "memory_evidence_correction",
    ...proof,
    staleRejected: true,
    claims: 0,
    readingRecords: 1,
  };
}
export function validateMemoryErase(a: unknown, b: unknown) {
  const proof = pair(a, b, "memory_erase", true);
  const first = z
    .object({ epoch: z.number().int().positive(), erased: z.literal(true) })
    .parse(a);
  const second = z
    .object({
      epoch: z.number().int().positive(),
      staleRejected: z.literal(true),
      records: z.literal(0),
      evidence: z.literal(0),
      claims: z.literal(0),
      collectionDisabled: z.literal(true),
      preferencesPreserved: z.literal(true),
    })
    .parse(b);
  assert.equal(first.epoch, second.epoch, "erase_epoch_mismatch");
  return {
    scenario: "memory_erase_fence",
    ...proof,
    staleRejected: true,
    records: 0,
    evidence: 0,
    claims: 0,
    collectionDisabled: true,
    preferencesPreserved: true,
  };
}
