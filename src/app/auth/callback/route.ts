import { z } from "zod";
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
  return json({ status: "authenticated" });
});
