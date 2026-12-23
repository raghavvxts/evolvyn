import { modules } from "../../../../modules/registry";
import { requireUser } from "../../../../server/session";
import { databaseError, endpoint, json } from "../../../../server/http";
export const GET = endpoint(async (request) => {
  const { client, user } = await requireUser(request);
  const { data, error } = await client
    .from("module_configs")
    .select("module_id,enabled,config,config_version,next_run_at")
    .eq("user_id", user.id)
    .limit(11);
  if (error) databaseError(error);
  return json({
    modules: modules.map((module) => ({
      ...module.register(),
      integrationStatus:
        module.id === "briefing" ? "available" : "setup_required",
      configuration: data?.find((row) => row.module_id === module.id) ?? null,
    })),
  });
});
