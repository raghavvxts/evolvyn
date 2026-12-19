import { test } from "node:test";
import assert from "node:assert/strict";
import type { CookieOptions } from "@supabase/ssr";
import { createCookieClient } from "../src/server/cookie-client";
import { verifyUser } from "../src/server/verified-user";
const user = {
  id: "11111111-1111-4111-8111-111111111111",
  aud: "authenticated",
  role: "authenticated",
  email: "test@example.com",
  app_metadata: {},
  user_metadata: {},
  created_at: "2026-01-01T00:00:00Z",
};
test("Supabase SSR uses PKCE and secure cookies; verified identity comes from Auth", async () => {
  const jar = new Map<string, { value: string; options: CookieOptions }>();
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  // Synthetic transport fixture only; production JWT verification stays in Supabase Auth.
  const token = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })}.fixture`;
  let rejected = false;
  let verifiedCalls = 0;
  let proof: unknown;
  const transport: typeof fetch = async (input, init) => {
    const url = String(input);
    assert.equal(init?.cache, "no-store");
    assert.ok(init?.signal);
    if (url.includes("/otp")) {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.create_user, false);
      assert.equal(body.code_challenge_method, "s256");
      assert.ok(body.code_challenge);
      return Response.json({});
    }
    if (url.includes("/token")) {
      proof = JSON.parse(String(init?.body)).code_verifier;
      return Response.json({
        access_token: token,
        refresh_token: "fixture-refresh",
        expires_in: 3600,
        token_type: "bearer",
        user,
      });
    }
    if (url.includes("/user")) {
      verifiedCalls++;
      if (rejected)
        return Response.json(
          { code: "bad_jwt", message: "Invalid token" },
          { status: 401 },
        );
      return Response.json(user);
    }
    throw new Error("Unexpected auth request");
  };
  const client = createCookieClient(
    "https://project.supabase.co",
    "publishable",
    {
      getAll: () =>
        [...jar].map(([name, cookie]) => ({ name, value: cookie.value })),
      setAll: (values) => {
        for (const { name, value, options } of values) {
          if (options.maxAge === 0) jar.delete(name);
          else jar.set(name, { value, options });
        }
      },
    },
    transport,
  );
  assert.equal(
    (
      await client.auth.signInWithOtp({
        email: user.email,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: "https://life.example/auth/callback",
        },
      })
    ).error,
    null,
  );
  assert.ok([...jar.keys()].some((key) => key.includes("code-verifier")));
  assert.equal(
    (await client.auth.exchangeCodeForSession("fixture-code")).error,
    null,
  );
  assert.ok(proof);
  for (const { options } of jar.values()) {
    assert.equal(options.httpOnly, true);
    assert.equal(options.secure, true);
    assert.equal(options.sameSite, "lax");
  }
  assert.equal((await verifyUser(client.auth)).id, user.id);
  assert.equal(verifiedCalls, 1);
  rejected = true;
  await assert.rejects(verifyUser(client.auth), {
    status: 401,
    code: "unauthorized",
  });
  assert.equal(verifiedCalls, 2);
});
test("callback without initiating PKCE verifier cannot establish a session", async () => {
  let requests = 0;
  const client = createCookieClient(
    "https://project.supabase.co",
    "publishable",
    { getAll: () => [], setAll: () => {} },
    async () => {
      requests++;
      return Response.json({});
    },
  );
  assert.ok((await client.auth.exchangeCodeForSession("unbound-code")).error);
  assert.equal(requests, 0);
  await assert.rejects(verifyUser(client.auth), { status: 401 });
});

test("PostgREST read errors fail once rather than sleeping through a serverless budget", async () => {
  let calls = 0;
  const client = createCookieClient(
    "https://project.supabase.co",
    "publishable",
    { getAll: () => [], setAll: () => {} },
    async () => {
      calls++;
      return Response.json(
        { message: "temporarily unavailable" },
        { status: 503, headers: { "Retry-After": "3600" } },
      );
    },
  );
  const response = await client
    .from("module_configs")
    .select("enabled")
    .abortSignal(AbortSignal.timeout(100));
  assert.equal(response.status, 503);
  assert.equal(calls, 1);
});
