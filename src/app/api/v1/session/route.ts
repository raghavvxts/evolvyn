import { requireUser } from "../../../../server/session";
import { endpoint, json } from "../../../../server/http";
export const GET = endpoint(async (request) => {
  const { user } = await requireUser(request);
  return json({ user: { id: user.id, email: user.email } });
});
