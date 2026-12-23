import { test } from "node:test";
import assert from "node:assert/strict";
import { modules, moduleRegistry } from "../src/modules/registry";
import { parseEnvironment } from "../src/core/env";
import { retryDelayMs } from "../src/core/jobs";
import type { ModuleServices } from "../src/core/module";
test("all eleven modules have unique registrations and disabled defaults", () => {
  assert.equal(modules.length, 11);
  assert.equal(moduleRegistry.size, 11);
  for (const module of modules) {
    assert.equal(module.register().id, module.id);
    assert.equal(module.validateConfig({}).enabled, false);
    assert.throws(() =>
      module.validateConfig({
        schedule: { intervalMinutes: 0, timeZone: "UTC" },
      }),
    );
    assert.throws(() =>
      module.validateConfig({
        schedule: { intervalMinutes: 5, timeZone: "bad/time" },
      }),
    );
    assert.throws(() => module.validateConfig({ secret: "reject" }));
  }
});
test("execution delegates ownership and does not run disabled modules", async () => {
  const module = modules[0]!;
  const context = {
    userId: "tenant",
    jobId: "job",
    idempotencyKey: "effect",
    signal: new AbortController().signal,
  };
  let calls = 0;
  const services: ModuleServices = {
    execute: async (id, received) => {
      calls++;
      assert.equal(id, module.id);
      assert.equal(received.userId, "tenant");
      return { status: "setup_required", summary: "Configure source" };
    },
    getStatus: async () => ({ health: "setup_required" }),
    getHistory: async () => [],
  };
  assert.equal(
    (await module.execute(context, {}, services)).status,
    "disabled",
  );
  assert.equal(calls, 0);
  assert.equal(
    (await module.execute(context, { enabled: true }, services)).status,
    "setup_required",
  );
  assert.equal(calls, 1);
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(
    module.execute(
      { ...context, signal: abort.signal },
      { enabled: true },
      services,
    ),
  );
});
test("environment rejects insecure origins and partial channel setup", () => {
  const env = {
    APP_URL: "https://life.example",
    SUPABASE_URL: "https://project.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "public",
    SUPABASE_SECRET_KEY: "secret",
    CRON_SECRET: "x".repeat(32),
  };
  assert.equal(parseEnvironment(env).APP_NAME, "Evolvyn");
  assert.throws(() =>
    parseEnvironment({ ...env, APP_URL: "http://localhost" }),
  );
  assert.throws(() =>
    parseEnvironment({ ...env, TELEGRAM_BOT_TOKEN: "token" }),
  );
  assert.throws(() => parseEnvironment({ ...env, RESEND_API_KEY: "key" }));
});
test("retry is exponential, bounded and validates attempts", () => {
  assert.equal(
    retryDelayMs(1, () => 0),
    500,
  );
  assert.equal(
    retryDelayMs(2, () => 0),
    1000,
  );
  assert.ok(retryDelayMs(100, () => 0.99) <= 3_600_000);
  assert.throws(() => retryDelayMs(0));
});
