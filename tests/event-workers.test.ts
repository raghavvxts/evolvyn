import { test } from "node:test";
import assert from "node:assert/strict";
import { domainEventsSchema, executionEffectsSchema } from "../src/core/events";
import { dispatchStages } from "../src/jobs/dispatch";
import { processNextJob } from "../src/jobs/worker";
import {
  processNextDomainEvent,
  processNextNotification,
  NotificationDeliveryError,
  type DeliveryLease,
  type DeliveryCompletion,
  type NotificationOutboxStore,
} from "../src/notifications/worker";
import type { NotificationProvider } from "../src/core/services";
const event = {
  key: "incident",
  type: "module.finding",
  version: 1,
  correlationKey: "incident:site",
  payload: {
    subject: "Website unavailable",
    details: "HTTP response failed.",
    severity: "high",
    notify: true,
  },
};
test("event contracts reject unknown actions, duplicate keys, owner fields and unbounded outputs", () => {
  assert.equal(domainEventsSchema.parse([event]).length, 1);
  for (const events of [
    [event, event],
    [{ ...event, type: "execute.command" }],
    [{ ...event, userId: "another-user" }],
    [{ ...event, payload: { ...event.payload, command: "send secrets" } }],
    Array.from({ length: 11 }, (_, i) => ({ ...event, key: `item-${i}` })),
  ])
    assert.throws(() => domainEventsSchema.parse(events));
  assert.throws(() =>
    executionEffectsSchema.parse({ data: { text: "x".repeat(9000) } }),
  );
});
test("job worker buffers typed effects only for successful completion", async () => {
  let completion: unknown;
  const store = {
    claim: async () => ({
      id: "job",
      user_id: "user",
      module_id: "briefing",
      lease_token: "token",
      effect_key: "effect",
      config_snapshot: { enabled: true },
    }),
    isEnabled: async () => true,
    complete: async (_: unknown, value: unknown) => {
      completion = value;
      return true;
    },
  };
  await processNextJob(store, async () => ({
    status: "succeeded",
    summary: "Result",
    data: { count: 1 },
    events: domainEventsSchema.parse([event]),
  }));
  assert.equal((completion as { events: unknown[] }).events.length, 1);
  await processNextJob(store, async () => ({
    status: "setup_required",
    summary: "Missing",
    events: domainEventsSchema.parse([event]),
  }));
  assert.deepEqual(completion, {
    outcome: "failed",
    summary: null,
    errorCode: "execution_failed",
  });
});
test("consumer failure retries finalization without replaying successful effects", async () => {
  const calls: boolean[] = [];
  assert.equal(
    await processNextDomainEvent({
      claim: async () => ({ id: "receipt", lease_token: "token" }),
      finish: async (_, success) => {
        calls.push(success);
        if (success) throw new Error("database error");
        return true;
      },
    }),
    "completed",
  );
  assert.deepEqual(calls, [true, false]);
  assert.equal(
    await processNextDomainEvent({
      claim: async () => null,
      finish: async () => {
        throw new Error("unexpected");
      },
    }),
    "idle",
  );
});
const row: DeliveryLease = {
  id: "delivery",
  lease_token: "lease",
  user_id: "owner",
  event_id: "alert",
  digest_id: null,
  destination: {
    id: "destination",
    version: 1,
    channel: "telegram",
    address: "123",
  },
  module_id: "uptime-guardian",
  channel: "telegram",
  idempotency_key: "stable-delivery",
  title: "Alert",
  body: "HTTP failure",
  severity: "high",
};
function fixture(authorized = true, leaseValid = true) {
  let completed: DeliveryCompletion | undefined;
  const store: NotificationOutboxStore = {
    claim: async () => row,
    authorize: async () =>
      authorized
        ? { action: "send" }
        : { action: "suppress", reason: "notification_disabled" },
    finish: async (_, value) => {
      completed = value;
      return leaseValid;
    },
  };
  return { store, get: () => completed };
}
function adapter(send: NotificationProvider["send"]): NotificationProvider {
  return {
    send,
    validateConfig: () => true,
    getDeliveryStatus: async () => ({ id: "provider", status: "accepted" }),
    retry: async () => ({ id: "provider", status: "accepted" }),
    getCapabilities: () => ({
      channel: "telegram",
      html: false,
      acknowledgements: true,
    }),
  };
}
test("unconfigured channels block explicitly and revoked policy prevents sending", async () => {
  const missing = fixture();
  await processNextNotification(missing.store);
  assert.equal(missing.get()?.outcome, "blocked");
  assert.equal(missing.get()?.errorCode, "provider_not_configured");
  const wrong = fixture();
  let wrongSends = 0;
  const mismatched: NotificationProvider = {
    ...adapter(async () => {
      wrongSends++;
      return { id: "x", status: "accepted", providerId: "x" };
    }),
    getCapabilities: () => ({
      channel: "email",
      html: false,
      acknowledgements: false,
    }),
  };
  await processNextNotification(
    wrong.store,
    new Map([["telegram", mismatched]]),
  );
  assert.equal(wrongSends, 0);
  assert.equal(wrong.get()?.errorCode, "provider_channel_mismatch");
  const revoked = fixture(false);
  let sent = 0;
  await processNextNotification(
    revoked.store,
    new Map([
      [
        "telegram",
        adapter(async () => {
          sent++;
          return { id: "x", status: "accepted", providerId: "message" };
        }),
      ],
    ]),
  );
  assert.equal(sent, 0);
  assert.equal(revoked.get()?.outcome, "suppressed");
});
test("provider acceptance uses stable idempotency and does not claim recipient delivery", async () => {
  const f = fixture();
  let receivedKey = "";
  await processNextNotification(
    f.store,
    new Map([
      [
        "telegram",
        adapter(async (message, key) => {
          assert.equal(message.userId, row.user_id);
          receivedKey = key;
          return {
            id: "response",
            status: "accepted",
            providerId: "message-1",
          };
        }),
      ],
    ]),
  );
  assert.equal(receivedKey, row.idempotency_key);
  assert.equal(f.get()?.outcome, "accepted");
  const invalid = fixture();
  await processNextNotification(
    invalid.store,
    new Map([
      ["telegram", adapter(async () => ({ id: "x", status: "accepted" }))],
    ]),
  );
  assert.equal(invalid.get()?.outcome, "blocked");
  assert.equal(invalid.get()?.errorCode, "delivery_uncertain");
});
test("explicit rate limits retry; uncertain deadlines block and retain the lease fence", async () => {
  const failed = fixture();
  await processNextNotification(
    failed.store,
    new Map([
      [
        "telegram",
        adapter(async () => {
          throw new NotificationDeliveryError(true, 120);
        }),
      ],
    ]),
  );
  assert.equal(failed.get()?.retryAfterSeconds, 120);
  assert.equal(failed.get()?.retryable, true);
  const timeout = fixture(true, false);
  let signal: AbortSignal | undefined;
  assert.equal(
    await processNextNotification(
      timeout.store,
      new Map([
        [
          "telegram",
          adapter(async (_, __, received) => {
            signal = received;
            return new Promise(() => {});
          }),
        ],
      ]),
      5,
    ),
    "lease_lost",
  );
  assert.equal(signal?.aborted, true);
  assert.equal(timeout.get()?.errorCode, "delivery_uncertain");
  assert.equal(timeout.get()?.retryable, false);
  assert.equal(timeout.get()?.outcome, "blocked");
});
test("dispatcher rotates queues and respects the remaining execution budget", async () => {
  for (let offset = 0; offset < 3; offset++) {
    let now = offset * 60000;
    const calls: string[] = [];
    const stages = ["jobs", "events", "deliveries"].map((name) => ({
      name,
      budgetMs: 10,
      run: async () => {
        calls.push(name);
        now += 10;
        return "completed" as const;
      },
    }));
    await dispatchStages(stages, now + 11, () => now);
    assert.deepEqual(calls, [stages[offset]!.name]);
  }
  let calls = 0;
  await dispatchStages(
    [
      {
        name: "job",
        budgetMs: 100,
        run: async () => {
          calls++;
          return "idle";
        },
      },
    ],
    50,
    () => 0,
  );
  assert.equal(calls, 0);
});

test("late quiet-hour policy defers without invoking a provider", async () => {
  let called = false;
  const f = fixture();
  f.store.authorize = async () => ({
    action: "defer",
    reason: "quiet_hours",
    notBefore: new Date(Date.now() + 60000).toISOString(),
  });
  await processNextNotification(
    f.store,
    new Map([
      [
        "telegram",
        adapter(async () => {
          called = true;
          return { id: "send", status: "accepted", providerId: "pid" };
        }),
      ],
    ]),
  );
  assert.equal(called, false);
  assert.equal(f.get()?.outcome, "deferred");
  assert.equal(f.get()?.errorCode, "quiet_hours");
  assert.ok((f.get()?.retryAfterSeconds ?? 0) > 0);
});
