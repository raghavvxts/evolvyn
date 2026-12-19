import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import {
  endpoint,
  HttpError,
  json,
  readJson,
  requireCronSecret,
  requireSameOrigin,
} from "../src/server/http";
import { encodeCursor, parsePagination } from "../src/server/pagination";
test("mutations reject missing, forged and cross-site origins", () => {
  const request = (headers: Record<string, string>) =>
    new Request("https://life.example/api", { method: "POST", headers });
  for (const headers of [
    {},
    { origin: "https://evil.example" },
    { origin: "https://life.example", "sec-fetch-site": "cross-site" },
  ])
    assert.throws(
      () => requireSameOrigin(request(headers), "https://life.example"),
      HttpError,
    );
  assert.doesNotThrow(() =>
    requireSameOrigin(
      request({ origin: "https://life.example" }),
      "https://life.example",
    ),
  );
});
test("dispatcher accepts only exact bearer secret", () => {
  const secret = "x".repeat(32);
  for (const authorization of [
    "",
    `Bearer ${"y".repeat(32)}`,
    `Bearer ${secret}suffix`,
  ])
    assert.throws(() =>
      requireCronSecret(
        new Request("https://life.example", { headers: { authorization } }),
        secret,
      ),
    );
  requireCronSecret(
    new Request("https://life.example", {
      headers: { authorization: `Bearer ${secret}` },
    }),
    secret,
  );
});
test("JSON boundary enforces media type, byte limit, syntax and schema", async () => {
  const schema = z.object({ enabled: z.boolean() }).strict();
  const request = (body: string, type = "application/json") =>
    new Request("https://life.example", {
      method: "POST",
      headers: { "content-type": type },
      body,
    });
  assert.deepEqual(await readJson(request('{"enabled":true}'), schema), {
    enabled: true,
  });
  await assert.rejects(readJson(request("{}", "text/plain"), schema), {
    status: 415,
  });
  await assert.rejects(readJson(request("x".repeat(100)), schema, 10), {
    status: 413,
  });
  await assert.rejects(readJson(request("{"), schema), { status: 400 });
  await assert.rejects(
    readJson(request('{"enabled":"true"}'), schema),
    z.ZodError,
  );
});
test("endpoint never exposes validation values or arbitrary error text", async () => {
  const request = new Request("https://life.example");
  const response = await endpoint(async () => {
    throw new HttpError(401, "unauthorized");
  })(request);
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json();
  assert.equal(body.error, "unauthorized");
  assert.ok(body.requestId);
  const valid = await endpoint(async () => json({ ok: true }))(request);
  assert.equal(valid.headers.get("cache-control"), "no-store");
});
test("keyset cursors validate both timestamp and UUID", () => {
  const row = {
    created_at: "2026-12-20T01:00:00+00:00",
    id: "11111111-1111-4111-8111-111111111111",
  };
  const parsed = parsePagination(
    `https://life.example?limit=10&cursor=${encodeCursor(row)}`,
  );
  assert.deepEqual(parsed.cursor, { at: row.created_at, id: row.id });
  assert.equal(parsed.limit, 10);
  assert.throws(() => parsePagination("https://life.example?limit=100000"));
  assert.throws(() => parsePagination("https://life.example?cursor=bad"));
  const injection = Buffer.from(
    JSON.stringify({ at: "now),user_id.neq.x", id: row.id }),
  ).toString("base64url");
  assert.throws(() =>
    parsePagination(`https://life.example?cursor=${injection}`),
  );
});
