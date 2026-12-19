import { eraseMemorySchema } from "../../../../domains/personal-context/schemas";
import { requireUser } from "../../../../server/session";
import {
  databaseError,
  endpoint,
  json,
  readJson,
} from "../../../../server/http";
import { readPreferences } from "../../../../server/personal-context";
export const GET = endpoint(async (request) => {
  const { client, user } = await requireUser(request);
  return json({
    preferences: await readPreferences(client, user.id),
    collections: ["records", "evidence", "skills"],
    export: "/api/v1/memory/export",
    ingestion: "manual_only",
    skillAssessment: "user_attested",
  });
});
export const DELETE = endpoint(async (request) => {
  const { client } = await requireUser(request, true);
  const { expectedEpoch } = await readJson(request, eraseMemorySchema);
  const { data, error } = await client.rpc("erase_personal_memory", {
    p_expected_epoch: expectedEpoch,
  });
  if (error) databaseError(error);
  return json(data);
});
