import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
async function freePort(): Promise<number> {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const port = address.port;
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  return port;
}
async function withServer(
  configured: boolean,
  check: (base: string) => Promise<void>,
) {
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
    APP_NAME: "Evolvyn Test",
    APP_URL: "https://life.example",
    SUPABASE_URL: "https://unconfigured.invalid",
    SUPABASE_PUBLISHABLE_KEY: "fixture-publishable",
    SUPABASE_SECRET_KEY: "fixture-server",
    CRON_SECRET: "x".repeat(32),
  };
  for (const key of [
    "TELEGRAM_BOT_TOKEN",
    "TELEGRAM_WEBHOOK_SECRET",
    "RESEND_API_KEY",
    "EMAIL_FROM",
    "EMAIL_REPLY_TO",
    "VERCEL",
  ])
    delete env[key];
  if (!configured) delete env.SUPABASE_SECRET_KEY;
  else {
    env.TELEGRAM_BOT_TOKEN = "test-bot-token";
    env.TELEGRAM_WEBHOOK_SECRET = "s".repeat(32);
  }
  const child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    { env, stdio: ["ignore", "pipe", "pipe"] },
  );
  let logs = "";
  child.stdout.on("data", (chunk) => {
    logs = (logs + String(chunk)).slice(-4000);
  });
  child.stderr.on("data", (chunk) => {
    logs = (logs + String(chunk)).slice(-4000);
  });
  const exited = once(child, "exit");
  try {
    let ready = false;
    for (let count = 0; count < 100; count++) {
      if (child.exitCode !== null)
        throw new Error(`Test server exited: ${logs}`);
      try {
        await fetch(`${base}/api/v1/health`, {
          signal: AbortSignal.timeout(500),
        });
        ready = true;
        break;
      } catch {
        await delay(100);
      }
    }
    assert.ok(ready, `Test server failed to start: ${logs}`);
    await check(base);
  } finally {
    child.kill("SIGTERM");
    await exited;
  }
}
test("production HTTP routes enforce auth, CSRF, worker secret and validation", async () => {
  await withServer(true, async (base) => {
    const webhook = `${base}/api/webhooks/telegram`;
    const unauthorized = await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "not json",
    });
    assert.equal(unauthorized.status, 401); // Secret verified before parsing.
    const ignored = await fetch(webhook, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-telegram-bot-api-secret-token": "s".repeat(32),
      },
      body: JSON.stringify({
        update_id: 1,
        message: {
          text: "/help",
          chat: { id: 123, type: "private" },
          from: { id: 123, is_bot: false },
        },
      }),
    });
    assert.equal(ignored.status, 200);
    assert.deepEqual(await ignored.json(), { ok: true });
    const root = await fetch(base);
    assert.match(root.headers.get("content-type") ?? "", /text\/html/);
    assert.equal(root.headers.get("x-content-type-options"), "nosniff");
    assert.match(root.headers.get("cache-control") ?? "", /no-store/);
    const html = await root.text();
    assert.match(html, /Evolvyn Test/);
    assert.match(html, /Your day. Moving forward/);
    assert.match(root.headers.get("content-security-policy") ?? "", /nonce-/);
    assert.ok(!html.includes("fixture-server"));
    const health = await fetch(`${base}/api/v1/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).liveConnectivity, "not_checked");
    for (const path of [
      "/api/v1/session",
      "/api/v1/briefing/items",
      "/api/v1/notification-preferences",
      "/api/v1/notification-setup",
      "/api/v1/notification-digests",
      "/api/v1/notification-deliveries/11111111-1111-4111-8111-111111111111/attempts",
      "/api/v1/notification-destinations/email",
      "/api/v1/notification-destinations/telegram",
      "/api/v1/notification-digests/11111111-1111-4111-8111-111111111111",
      "/api/v1/domain-events",
      "/api/v1/module-results",
      "/api/v1/notifications",
      "/api/v1/notifications/11111111-1111-4111-8111-111111111111",
      "/api/v1/notifications/11111111-1111-4111-8111-111111111111/sources",
      "/api/v1/domain-events/11111111-1111-4111-8111-111111111111",
      "/api/v1/domain-events/11111111-1111-4111-8111-111111111111/consumers",
      "/api/v1/domain-consumptions/11111111-1111-4111-8111-111111111111",
      "/api/v1/notification-deliveries/11111111-1111-4111-8111-111111111111",
      "/api/v1/preferences",
      "/api/v1/memory",
      "/api/v1/memory/records",
      "/api/v1/memory/evidence",
      "/api/v1/memory/skills",
      "/api/v1/memory/export",
      "/api/v1/memory/records/11111111-1111-4111-8111-111111111111",
      "/api/v1/modules",
      "/api/v1/jobs",
      "/api/v1/modules/briefing/history",
    ]) {
      const response = await fetch(`${base}${path}`);
      assert.equal(response.status, 401, path);
      assert.equal((await response.json()).error, "unauthorized");
    }
    for (const [path, method] of [
      ["/api/v1/preferences", "PATCH"],
      ["/api/v1/notification-preferences", "PUT"],
      ["/api/v1/notification-destinations/email", "POST"],
      ["/api/v1/notification-destinations/telegram", "DELETE"],
      [
        "/api/v1/domain-consumptions/11111111-1111-4111-8111-111111111111/retry",
        "POST",
      ],
      [
        "/api/v1/notification-deliveries/11111111-1111-4111-8111-111111111111/retry",
        "POST",
      ],
      ["/api/v1/preferences", "DELETE"],
      ["/api/v1/memory", "DELETE"],
      ["/api/v1/memory/records/11111111-1111-4111-8111-111111111111", "PUT"],
      [
        "/api/v1/memory/evidence/11111111-1111-4111-8111-111111111111",
        "DELETE",
      ],
    ] as const) {
      const cross = await fetch(`${base}${path}`, {
        method,
        headers: { origin: "https://evil.example" },
      });
      assert.equal(cross.status, 403);
      const noSession = await fetch(`${base}${path}`, {
        method,
        headers: { origin: "https://life.example" },
      });
      assert.equal(noSession.status, 401);
    }
    const config = await fetch(`${base}/api/v1/modules/briefing/config`, {
      method: "PUT",
      headers: { origin: "https://evil.example" },
    });
    assert.equal(config.status, 403);
    const run = await fetch(`${base}/api/v1/modules/briefing/run`, {
      method: "POST",
      headers: { origin: "https://life.example" },
    });
    assert.equal(run.status, 401);
    for (const authorization of ["", "Bearer wrong"]) {
      const response = await fetch(`${base}/api/internal/dispatch`, {
        method: "POST",
        headers: { authorization },
      });
      assert.equal(response.status, 401);
    }
    assert.equal((await fetch(`${base}/api/internal/dispatch`)).status, 405);
    assert.equal(
      (await fetch(`${base}/auth/sign-out`, { method: "POST" })).status,
      403,
    );
    assert.equal(
      (
        await fetch(`${base}/auth/sign-in`, {
          method: "POST",
          headers: {
            origin: "https://life.example",
            "content-type": "application/json",
          },
          body: '{"email":"invalid"}',
        })
      ).status,
      400,
    );
    const callback = await fetch(
      `${base}/auth/callback?code=unbound&next=https://evil.example`,
    );
    assert.equal(callback.status, 400);
    assert.equal(callback.headers.get("location"), null);
  });
});
test("production health reports missing setup without leaking credentials", async () => {
  await withServer(false, async (base) => {
    const response = await fetch(`${base}/api/v1/health`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: "setup_required" });
  });
});
