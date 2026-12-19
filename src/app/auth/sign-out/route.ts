import { requireUser } from "../../../server/session";
import { endpoint, HttpError, json } from "../../../server/http";
export const POST = endpoint(async (request) => {
  const { client } = await requireUser(request, true);
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw new HttpError(503, "authentication_unavailable");
  return json({ status: "signed_out" });
});
