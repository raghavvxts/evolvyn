import {
  notificationDefaults,
  notificationPreferencesInput,
} from "../../../../domains/notifications/schemas";
import { requireUser } from "../../../../server/session";
import {
  databaseError,
  endpoint,
  json,
  readJson,
} from "../../../../server/http";
export const GET = endpoint(async (request) => {
  const { client, user } = await requireUser(request);
  const { data, error } = await client
    .from("notification_preferences")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) databaseError(error);
  return json({
    preferences: data ?? {
      user_id: user.id,
      version: 0,
      settings: notificationDefaults,
    },
  });
});
export const PUT = endpoint(async (request) => {
  const { client } = await requireUser(request, true);
  const input = await readJson(request, notificationPreferencesInput);
  const { data, error } = await client
    .rpc("update_notification_preferences", {
      p_expected_version: input.expectedVersion,
      p_settings: input.settings,
    })
    .single();
  if (error) databaseError(error);
  return json({ preferences: data });
});
