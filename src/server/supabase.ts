import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getEnvironment } from "./env";
import {
  boundedFetch,
  createCookieClient,
  postgrestOptions,
} from "./cookie-client";
export async function createUserClient() {
  const env = getEnvironment();
  const jar = await cookies();
  return createCookieClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    getAll: () => jar.getAll(),
    setAll: (values) => {
      for (const { name, value, options } of values)
        jar.set(name, value, options);
    },
  });
}
export function createAdminClient() {
  const env = getEnvironment();
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    db: postgrestOptions,
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { fetch: boundedFetch() },
  });
}
