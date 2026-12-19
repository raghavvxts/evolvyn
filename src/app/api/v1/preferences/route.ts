import {
  preferencesPatchSchema,
  preferenceResetSchema,
} from "../../../../domains/personal-context/schemas";
import { requireUser } from "../../../../server/session";
import {
  databaseError,
  endpoint,
  json,
  readJson,
} from "../../../../server/http";
import {
  profileResponse,
  readPreferences,
} from "../../../../server/personal-context";
export const GET = endpoint(async (request) => {
  const { client, user } = await requireUser(request);
  return json({ preferences: await readPreferences(client, user.id) });
});
export const PATCH = endpoint(async (request) => {
  const { client } = await requireUser(request, true);
  const input = await readJson(request, preferencesPatchSchema);
  const { data, error } = await client
    .rpc("update_personal_preferences", {
      p_expected_version: input.expectedVersion,
      p_patch: input.preferences,
      p_reset: false,
    })
    .single();
  if (error) databaseError(error);
  return json({ preferences: profileResponse(data) });
});
export const DELETE = endpoint(async (request) => {
  const { client } = await requireUser(request, true);
  const input = await readJson(request, preferenceResetSchema);
  const { data, error } = await client
    .rpc("update_personal_preferences", {
      p_expected_version: input.expectedVersion,
      p_patch: {},
      p_reset: true,
    })
    .single();
  if (error) databaseError(error);
  return json({ preferences: profileResponse(data), reset: true });
});
