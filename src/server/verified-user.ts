import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "./http";
export async function verifyUser(
  auth: Pick<SupabaseClient["auth"], "getUser">,
) {
  // Session cookies alone are untrusted; ask Supabase Auth to validate them.
  const { data, error } = await auth.getUser();
  if (
    error &&
    (error.name === "AuthRetryableFetchError" || (error.status ?? 0) >= 500)
  )
    throw new HttpError(503, "authentication_unavailable");
  if (error || !data.user) throw new HttpError(401, "unauthorized");
  return data.user;
}
