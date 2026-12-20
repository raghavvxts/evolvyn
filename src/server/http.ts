import { randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}
export function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
export function endpoint(handler: (request: Request) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const requestId = randomUUID();
    try {
      const response = await handler(request);
      response.headers.set("X-Request-Id", requestId);
      return response;
    } catch (error) {
      const status =
        error instanceof HttpError
          ? error.status
          : error instanceof z.ZodError
            ? 400
            : 500;
      const code =
        error instanceof HttpError
          ? error.code
          : error instanceof z.ZodError
            ? "invalid_input"
            : "internal_error";
      // Never log request URLs, cookies, email, auth codes or upstream exception text.
      if (status >= 500)
        console.error(JSON.stringify({ level: "error", requestId, code }));
      const response = json({ error: code, requestId }, status);
      response.headers.set("X-Request-Id", requestId);
      if (status === 429) response.headers.set("Retry-After", "60");
      return response;
    }
  };
}
export function requireSameOrigin(request: Request, appUrl: string): void {
  const expected = new URL(appUrl).origin;
  if (
    request.headers.get("origin") !== expected ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new HttpError(403, "invalid_origin");
}
export function requireCronSecret(request: Request, secret: string): void {
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  )
    throw new HttpError(401, "unauthorized");
}
export async function readJson<T>(
  request: Request,
  schema: z.ZodType<T>,
  maxBytes = 8192,
): Promise<T> {
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim() !==
    "application/json"
  )
    throw new HttpError(415, "json_required");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "invalid_json");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new HttpError(413, "body_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  let value: unknown;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "invalid_json");
  }
  return schema.parse(value);
}
export function databaseError(error: {
  message: string;
  code?: string;
}): never {
  const code = error.message;
  if (code === "rate_limited") throw new HttpError(429, code);
  if (["job_not_found", "outbox_not_found"].includes(code))
    throw new HttpError(404, code);
  if (
    [
      "module_disabled",
      "job_not_retryable",
      "version_conflict",
      "profile_changed",
      "memory_disabled",
      "outbox_not_retryable",
      "effect_conflict",
      "email_not_verified",
    ].includes(code)
  )
    throw new HttpError(409, code);
  if (error.code === "23505") throw new HttpError(409, "version_conflict");
  if (error.code === "23503") throw new HttpError(400, "invalid_reference");
  if (
    ["22023", "22007", "22008", "22P02", "23514", "23502"].includes(
      error.code ?? "",
    )
  )
    throw new HttpError(400, "invalid_input");
  throw new HttpError(503, "database_unavailable");
}
