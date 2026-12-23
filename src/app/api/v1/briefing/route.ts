import { requireUser } from "../../../../server/session";
import { databaseError, endpoint, json } from "../../../../server/http";
export const GET = endpoint(async (request) => {
  const { client, user } = await requireUser(request);
  const { data, error } = await client
    .from("module_results")
    .select("id,module_id,created_at,data")
    .eq("user_id", user.id)
    .eq("module_id", "briefing")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1);
  if (error) databaseError(error);
  return json({ results: data ?? [] });
});
