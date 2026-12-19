import "server-only";
import { createUserClient } from "./supabase";
import { getEnvironment } from "./env";
import { requireSameOrigin } from "./http";
import { verifyUser } from "./verified-user";
export async function requireUser(request: Request, mutation = false) {
  if (mutation) requireSameOrigin(request, getEnvironment().APP_URL);
  const client = await createUserClient();
  const user = await verifyUser(client.auth);
  return { client, user };
}
