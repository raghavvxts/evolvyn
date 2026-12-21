import assert from "node:assert/strict";
import { z } from "zod";
const processId = z.number().int().positive();
function distinct(a: number, b: number, peer: number) {
  assert.notEqual(a, b, "distinct_backend_required");
  assert.equal(peer, a, "peer_backend_mismatch");
}
export function validateClaimOverlap(first: unknown, second: unknown) {
  const a = z
    .object({
      scenario: z.literal("skip_locked_a"),
      pid: processId,
      jobId: z.uuid(),
      rolledBack: z.literal(true),
    })
    .parse(first);
  const b = z
    .object({
      scenario: z.literal("skip_locked_b"),
      pid: processId,
      peerPid: processId,
      jobId: z.uuid(),
      overlapObserved: z.literal(true),
      rolledBack: z.literal(true),
    })
    .parse(second);
  distinct(a.pid, b.pid, b.peerPid);
  assert.notEqual(a.jobId, b.jobId, "exclusive_jobs_required");
  return {
    scenario: "skip_locked",
    backendPids: [a.pid, b.pid],
    distinctJobs: true,
    rolledBack: true,
  };
}
export function validateVersionOverlap(first: unknown, second: unknown) {
  const a = z
    .object({
      scenario: z.literal("version_a"),
      pid: processId,
      committedVersion: z.number().int().positive(),
    })
    .parse(first);
  const b = z
    .object({
      scenario: z.literal("version_b"),
      pid: processId,
      peerPid: processId,
      waitMs: z.number().min(100),
      staleWriteRejected: z.literal(true),
    })
    .parse(second);
  distinct(a.pid, b.pid, b.peerPid);
  return {
    scenario: "version_conflict",
    backendPids: [a.pid, b.pid],
    committedVersion: a.committedVersion,
    lockWaitMs: b.waitMs,
    staleWriteRejected: true,
  };
}
export function validateLeaseOverlap(first: unknown, second: unknown) {
  const a = z
    .object({
      scenario: z.literal("lease_a"),
      pid: processId,
      jobId: z.uuid(),
      staleCompletionRejected: z.literal(true),
      effects: z.literal(0),
    })
    .parse(first);
  const b = z
    .object({
      scenario: z.literal("lease_b"),
      pid: processId,
      peerPid: processId,
      jobId: z.uuid(),
      replacementClaimed: z.literal(true),
    })
    .parse(second);
  distinct(a.pid, b.pid, b.peerPid);
  assert.equal(a.jobId, b.jobId, "replacement_job_mismatch");
  return {
    scenario: "lease_replacement",
    backendPids: [a.pid, b.pid],
    staleCompletionRejected: true,
    effects: 0,
  };
}
export function validateDisableOverlap(first: unknown, second: unknown) {
  const a = z
    .object({
      scenario: z.literal("disable_a"),
      pid: processId,
      jobId: z.uuid(),
      cancelled: z.literal(true),
      effects: z.literal(0),
    })
    .parse(first);
  const b = z
    .object({
      scenario: z.literal("disable_b"),
      pid: processId,
      peerPid: processId,
      disabled: z.literal(true),
    })
    .parse(second);
  distinct(a.pid, b.pid, b.peerPid);
  return {
    scenario: "module_disable",
    backendPids: [a.pid, b.pid],
    cancelled: true,
    effects: 0,
  };
}
