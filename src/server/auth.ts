import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { getEnvironment } from "./env";
import { createAdminClient, createUserClient } from "./supabase";
import {
  databaseError,
  endpoint,
  HttpError,
  json,
  readJson,
  requireSameOrigin,
} from "./http";
const signInSchema = z.object({ email: z.email().max(254) }).strict();
export const signIn = endpoint(async (request) => {
  const env = getEnvironment();
  requireSameOrigin(request, env.APP_URL);
  const { email } = await readJson(request, signInSchema);
  // Only trust Vercel's platform-owned client IP header, never arbitrary forwarded headers.
  const ip =
    process.env.VERCEL === "1"
      ? (request.headers.get("x-vercel-forwarded-for") ?? "unknown")
      : "unknown";
  const hash = (value: string) =>
    createHmac("sha256", env.CRON_SECRET).update(value).digest("hex");
  const admin = createAdminClient();
  for (const [key, limit, seconds] of [
    [`auth-ip:${hash(ip)}`, 5, 60],
    [`auth-email:${hash(email.toLowerCase())}`, 3, 300],
    ["auth-global", 50, 86400],
  ] as const) {
    const { data, error } = await admin.rpc("consume_api_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: seconds,
    });
    if (error) databaseError(error);
    if (data !== true) throw new HttpError(429, "rate_limited");
  }
  const client = await createUserClient();
  const { error } = await client.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: new URL("/auth/callback", env.APP_URL).href,
    },
  });
  // Same response for unknown accounts; no address or provider diagnostics are exposed.
  if (error && (error.status === 429 || (error.status ?? 0) >= 500))
    throw new HttpError(
      error.status === 429 ? 429 : 503,
      error.status === 429 ? "rate_limited" : "authentication_unavailable",
    );
  return json(
    {
      status: "requested",
      message: "If this account can sign in, a link will be sent.",
    },
    202,
  );
});
