import "server-only";
import { z } from "zod";
import { moduleRegistry } from "../modules/registry";
import { requireUser } from "./session";
import { databaseError, HttpError, json, readJson } from "./http";
export async function configureModule(request: Request, moduleId: string) {
  const { client } = await requireUser(request, true);
  const module = moduleRegistry.get(moduleId);
  if (!module) throw new HttpError(404, "module_not_found");
  const config = await readJson(request, module.getConfigSchema());
  const { data, error } = await client.rpc("save_module_config", {
    p_module_id: moduleId,
    p_config: config,
  });
  if (error) databaseError(error);
  return json({ configuration: data });
}
export async function enqueueModule(request: Request, moduleId: string) {
  const { client } = await requireUser(request, true);
  if (!moduleRegistry.has(moduleId))
    throw new HttpError(404, "module_not_found");
  const key = z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,128}$/)
    .parse(request.headers.get("idempotency-key"));
  const { data, error } = await client.rpc("enqueue_module_job", {
    p_module_id: moduleId,
    p_idempotency_key: key,
  });
  if (error) databaseError(error);
  return json({ jobId: data }, 202);
}
