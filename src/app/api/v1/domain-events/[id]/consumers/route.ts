import { z } from "zod";
import { requireUser } from "../../../../../../server/session";
import {
  databaseError,
  endpoint,
  HttpError,
  json,
} from "../../../../../../server/http";
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const params = await context.params;
  return endpoint(async (request) => {
    const { client, user } = await requireUser(request);
    const id = z.uuid().parse(params.id);
    const event = await client
      .from("domain_events")
      .select("id")
      .eq("user_id", user.id)
      .eq("id", id)
      .maybeSingle();
    if (event.error) databaseError(event.error);
    if (!event.data) throw new HttpError(404, "outbox_not_found");
    const { data, error } = await client
      .from("domain_event_consumptions")
      .select("*")
      .eq("user_id", user.id)
      .eq("event_id", id)
      .limit(10);
    if (error) databaseError(error);
    return json({ consumers: data });
  })(request);
}
