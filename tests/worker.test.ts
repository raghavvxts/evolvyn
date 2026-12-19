import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createModuleExecutor,
  processNextJob,
  type ClaimedJob,
  type Completion,
  type JobStore,
} from "../src/jobs/worker";
const job: ClaimedJob = {
  id: "job",
  user_id: "tenant",
  module_id: "briefing",
  lease_token: "token",
  effect_key: "stable-effect",
  config_snapshot: { enabled: true },
};
function fixture(
  options: { enabled?: boolean; leaseValid?: boolean; empty?: boolean } = {},
) {
  let completion: Completion | undefined;
  const store: JobStore = {
    claim: async () => (options.empty ? null : job),
    isEnabled: async () => options.enabled ?? true,
    complete: async (_, value) => {
      completion = value;
      return options.leaseValid ?? true;
    },
  };
  return { store, completion: () => completion };
}
test("worker records setup-required rather than invented success", async () => {
  const fixtureStore = fixture();
  assert.equal(await processNextJob(fixtureStore.store), "completed");
  assert.equal(fixtureStore.completion()?.outcome, "setup_required");
});
test("worker preserves owner and effect identity for handlers", async () => {
  const fixtureStore = fixture();
  const execute = createModuleExecutor(
    new Map([
      [
        "briefing",
        async (context) => {
          assert.equal(context.userId, job.user_id);
          assert.equal(context.idempotencyKey, job.effect_key);
          return {
            status: "succeeded" as const,
            summary: "Verified handler result",
          };
        },
      ],
    ]),
  );
  await processNextJob(fixtureStore.store, execute);
  assert.equal(fixtureStore.completion()?.outcome, "succeeded");
});
test("disabled modules do not call external execution", async () => {
  const fixtureStore = fixture({ enabled: false });
  await processNextJob(fixtureStore.store, async () => {
    throw new Error("must not execute");
  });
  assert.equal(fixtureStore.completion()?.outcome, "cancelled");
});
test("deadline aborts handler and records timeout once", async () => {
  const fixtureStore = fixture();
  let signal: AbortSignal | undefined;
  await processNextJob(
    fixtureStore.store,
    async (_, received) => {
      signal = received;
      return new Promise(() => {});
    },
    5,
  );
  assert.equal(signal?.aborted, true);
  assert.equal(fixtureStore.completion()?.outcome, "timed_out");
});
test("failures are sanitized and stale leases are not reported complete", async () => {
  const fixtureStore = fixture({ leaseValid: false });
  assert.equal(
    await processNextJob(fixtureStore.store, async () => {
      throw new Error("secret upstream body");
    }),
    "lease_lost",
  );
  assert.deepEqual(fixtureStore.completion(), {
    outcome: "failed",
    summary: null,
    errorCode: "execution_failed",
  });
  assert.equal(await processNextJob(fixture({ empty: true }).store), "idle");
});
