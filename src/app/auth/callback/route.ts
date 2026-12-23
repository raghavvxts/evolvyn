import { z } from "zod";
import { getEnvironment } from "../../../server/env";
import { createUserClient } from "../../../server/supabase";
import { endpoint, HttpError, json } from "../../../server/http";
export const GET = endpoint(async (request) => {
  const code = z
    .string()
    .min(1)
    .max(2048)
    .parse(new URL(request.url).searchParams.get("code"));
  const client = await createUserClient();
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) throw new HttpError(400, "invalid_auth_callback");
  // PKCE binds callback to the initiating browser. No user-controlled redirects.
  if (request.headers.get("accept")?.includes("text/html"))
    return Response.redirect(new URL("/", getEnvironment().APP_URL), 303);
  return json({ status: "authenticated" });
});
