import { test } from "node:test";
import assert from "node:assert/strict";
import type { NotificationMessage } from "../src/core/services";
import { TelegramProvider } from "../src/notifications/providers/telegram";
import { ResendProvider } from "../src/notifications/providers/resend";
import {
  NotificationDeliveryError,
  processNextNotification,
  type DeliveryLease,
} from "../src/notifications/worker";
import { notificationSetup } from "../src/notifications/setup";
import { hostedVerificationConfig } from "../src/verification/hosted";
import type { ProviderFetch } from "../src/notifications/providers/http";
const message: NotificationMessage = {
  eventId: "11111111-1111-4111-8111-111111111111",
  kind: "alert",
  userId: "owner",
  moduleId: "briefing",
  severity: "high",
  title: "Deadline tomorrow",
  text: "Submit the reviewed project.\nDetails: https://example.test/task",
  destination: {
    id: "destination",
    version: 1,
    channel: "telegram",
    address: "123",
  },
};
const telegramConfig = { token: "123:fixture-token" };
const emailConfig = {
  apiKey: "fixture-api-key",
  from: "alerts@example.test",
  replyTo: "help@example.test",
};
const emailMessage: NotificationMessage = {
  ...message,
  destination: {
    ...message.destination,
    channel: "email",
    address: "recipient@example.test",
  },
};
const signal = () => new AbortController().signal;
const response = (data: unknown, status = 200, headers?: HeadersInit) =>
  new Response(JSON.stringify(data), {
    status,
    ...(headers ? { headers } : {}),
  });
const transport =
  (data: unknown, status = 200, headers?: HeadersInit): ProviderFetch =>
  async () =>
    response(data, status, headers);
async function errorOf(action: () => Promise<unknown>) {
  try {
    await action();
    assert.fail("expected failure");
  } catch (error) {
    assert.ok(error instanceof NotificationDeliveryError);
    assert.equal(error.message, "Notification provider unavailable");
    return error;
  }
}
test("Telegram sends bounded plain text to fixed endpoint without markup, previews or paid broadcasts", async () => {
  let calls = 0;
  const provider = new TelegramProvider(telegramConfig, async (url, init) => {
    calls++;
    assert.equal(
      String(url),
      "https://api.telegram.org/bot123:fixture-token/sendMessage",
    );
    assert.equal(init?.redirect, "error");
    assert.equal(init?.cache, "no-store");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.chat_id, "123");
    assert.equal(body.text, `${message.title}\n\n${message.text}`);
    assert.deepEqual(body.link_preview_options, { is_disabled: true });
    assert.equal(body.protect_content, true);
    assert.equal(body.parse_mode, undefined);
    assert.equal(body.allow_paid_broadcast, undefined);
    return response({
      ok: true,
      result: { message_id: 42, chat: { id: 123 } },
    });
  });
  assert.deepEqual(await provider.send(message, "delivery:key", signal()), {
    id: "delivery:key",
    status: "accepted",
    providerId: "123:42",
  });
  assert.equal(calls, 1);
  assert.deepEqual(await provider.getDeliveryStatus("123:42"), {
    id: "123:42",
    status: "unknown",
  });
  await errorOf(() => provider.retry());
  assert.equal(calls, 1);
});
test("Telegram rate limits retry, permanent errors stop, and ambiguous results never blindly resend", async () => {
  const rate = new TelegramProvider(
    telegramConfig,
    transport(
      {
        ok: false,
        error_code: 429,
        description: "untrusted secret",
        parameters: { retry_after: 12 },
      },
      429,
    ),
  );
  const error = await errorOf(() => rate.send(message, "key", signal()));
  assert.equal(error.retryable, true);
  assert.equal(error.retryAfterSeconds, 12);
  assert.equal(error.uncertain, false);
  for (const [status, data] of [
    [403, { ok: false, error_code: 403, description: "token-secret" }],
    [400, { ok: false, error_code: 400 }],
  ] as const) {
    const e = await errorOf(() =>
      new TelegramProvider(telegramConfig, transport(data, status)).send(
        message,
        "key",
        signal(),
      ),
    );
    assert.equal(e.retryable, false);
    assert.equal(e.uncertain, false);
  }
  for (const fetcher of [
    transport({ ok: false, error_code: 500 }, 500),
    transport({ ok: true, result: { message_id: 1, chat: { id: 456 } } }),
    async () => {
      throw new Error("URL contains private bot token");
    },
    async () => new Response("not json"),
  ] as ProviderFetch[]) {
    const e = await errorOf(() =>
      new TelegramProvider(telegramConfig, fetcher).send(
        message,
        "key",
        signal(),
      ),
    );
    assert.equal(e.retryable, false);
    assert.equal(e.uncertain, true);
  }
});
test("Resend uses verified email, one recipient, plain text and stable idempotency; no delivery claim", async () => {
  const payloads: string[] = [];
  const providerId = "22222222-2222-4222-8222-222222222222";
  const provider = new ResendProvider(emailConfig, async (url, init) => {
    assert.equal(String(url), "https://api.resend.com/emails");
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("authorization"), "Bearer fixture-api-key");
    assert.equal(headers.get("idempotency-key"), "delivery:key");
    payloads.push(String(init?.body));
    const body = JSON.parse(String(init?.body));
    assert.deepEqual(body.to, ["recipient@example.test"]);
    assert.equal(body.reply_to, "help@example.test");
    assert.equal(body.text, emailMessage.text);
    assert.equal(body.html, undefined);
    assert.equal(body.cc, undefined);
    assert.equal(body.bcc, undefined);
    return response({ id: providerId });
  });
  assert.deepEqual(
    await provider.send(emailMessage, "delivery:key", signal()),
    { id: "delivery:key", status: "accepted", providerId },
  );
  await provider.send(emailMessage, "delivery:key", signal());
  assert.equal(payloads[0], payloads[1]);
  assert.equal(
    (await provider.getDeliveryStatus(providerId)).status,
    "unknown",
  );
  await errorOf(() => provider.retry());
});
test("Resend safely classifies 429, permanent errors, malformed receipts and ambiguous outages", async () => {
  const rate = await errorOf(() =>
    new ResendProvider(
      emailConfig,
      transport({ message: "rate" }, 429, { "retry-after": "75" }),
    ).send(emailMessage, "key", signal()),
  );
  assert.equal(rate.retryable, true);
  assert.equal(rate.retryAfterSeconds, 75);
  const dateRate = await errorOf(() =>
    new ResendProvider(
      emailConfig,
      transport({}, 429, {
        "retry-after": new Date(Date.now() + 120000).toUTCString(),
      }),
    ).send(emailMessage, "key", signal()),
  );
  assert.ok(dateRate.retryAfterSeconds > 110);
  for (const status of [400, 401, 403, 409, 422]) {
    const e = await errorOf(() =>
      new ResendProvider(
        emailConfig,
        transport({ message: "private details" }, status),
      ).send(emailMessage, "key", signal()),
    );
    assert.equal(e.retryable, false);
    assert.equal(e.uncertain, false);
  }
  for (const fetcher of [
    transport({}, 200),
    transport({}, 503),
    async () => {
      throw new Error("secret");
    },
  ] as ProviderFetch[]) {
    const e = await errorOf(() =>
      new ResendProvider(emailConfig, fetcher).send(
        emailMessage,
        "key",
        signal(),
      ),
    );
    assert.equal(e.uncertain, true);
    assert.equal(e.retryable, false);
  }
});
test("provider boundaries reject invalid destinations/configuration and bound response bodies", async () => {
  let called = false;
  const never: ProviderFetch = async () => {
    called = true;
    throw new Error("unexpected");
  };
  await errorOf(() =>
    new TelegramProvider(telegramConfig, never).send(
      emailMessage,
      "key",
      signal(),
    ),
  );
  await errorOf(() =>
    new ResendProvider(emailConfig, never).send(message, "key", signal()),
  );
  await errorOf(() =>
    new TelegramProvider(telegramConfig, never).send(
      { ...message, text: "x".repeat(4096) },
      "key",
      signal(),
    ),
  );
  await errorOf(() =>
    new ResendProvider(emailConfig, never).send(
      emailMessage,
      "key\r\nforged",
      signal(),
    ),
  );
  assert.equal(called, false);
  assert.throws(
    () => new TelegramProvider({ token: "https://malicious.test" }),
  );
  assert.throws(
    () => new ResendProvider({ ...emailConfig, from: "header\r\ninjection" }),
  );
  const big = new ResendProvider(
    emailConfig,
    async () => new Response("x".repeat(65537)),
  );
  assert.equal(
    (await errorOf(() => big.send(emailMessage, "key", signal()))).uncertain,
    true,
  );
});
test("uncertain provider acceptance blocks in outbox rather than automatically retrying", async () => {
  const lease: DeliveryLease = {
    ...message,
    id: "delivery",
    event_id: message.eventId,
    digest_id: null,
    user_id: "owner",
    module_id: "briefing",
    channel: "telegram",
    idempotency_key: "key",
    body: message.text,
    lease_token: "lease",
  };
  let outcome: unknown;
  await processNextNotification(
    {
      claim: async () => lease,
      authorize: async () => ({ action: "send" }),
      finish: async (_, value) => {
        outcome = value;
        return true;
      },
    },
    new Map([
      [
        "telegram",
        new TelegramProvider(telegramConfig, async () => {
          throw new Error("upstream private details");
        }),
      ],
    ]),
  );
  assert.deepEqual(outcome, {
    outcome: "blocked",
    providerId: null,
    errorCode: "delivery_uncertain",
    retryable: false,
    retryAfterSeconds: 0,
  });
});
test("setup reports only capability booleans and never activates providers from credentials", () => {
  const setup = notificationSetup({
    TELEGRAM_BOT_TOKEN: "secret",
    TELEGRAM_WEBHOOK_SECRET: "secret",
    RESEND_API_KEY: "secret",
    EMAIL_FROM: "sender@example.test",
  });
  assert.equal(setup.telegram.credentialsPresent, true);
  assert.equal(setup.email.credentialsPresent, true);
  assert.equal(setup.telegram.active, false);
  assert.equal(setup.email.active, false);
  assert.doesNotMatch(JSON.stringify(setup), /secret|sender@example/);
});
test("hosted verifier requires explicit disposable reference matching URL before any network access", () => {
  const ref = "a".repeat(20);
  const valid = {
    HOSTED_VERIFY_PROJECT_REF: ref,
    HOSTED_VERIFY_DISPOSABLE: "true",
    SUPABASE_URL: `https://${ref}.supabase.co`,
    SUPABASE_PUBLISHABLE_KEY: "publishable",
    SUPABASE_SECRET_KEY: "secret",
  };
  assert.equal(hostedVerificationConfig(valid).ref, ref);
  for (const patch of [
    { HOSTED_VERIFY_DISPOSABLE: "false" },
    { HOSTED_VERIFY_PROJECT_REF: "" },
    { SUPABASE_URL: "https://another.supabase.co" },
    { SUPABASE_SECRET_KEY: "" },
    { SUPABASE_URL: `https://${ref}.supabase.co/path` },
  ])
    assert.throws(
      () => hostedVerificationConfig({ ...valid, ...patch }),
      /hosted_configuration_required/,
    );
});

test("deployed catalog report SQL runs against all migrations and reports application RLS", async () => {
  const { createTestDatabase } = await import("./helpers/database");
  const { readFile } = await import("node:fs/promises");
  const db = await createTestDatabase();
  try {
    const report = await db.exec(
      await readFile(
        new URL("../supabase/verification/security.sql", import.meta.url),
        "utf8",
      ),
    );
    assert.equal(report.length, 6);
    assert.ok(report[0]!.rows.length > 20);
    assert.ok(report[0]!.rows.every((row) => row.rls_enabled === true));
  } finally {
    await db.close();
  }
});
