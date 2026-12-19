import { z } from "zod";
import { requireUser } from "../../../../../server/session";
import {
  databaseError,
  endpoint,
  HttpError,
  json,
} from "../../../../../server/http";
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const params = await context.params;
  return endpoint(async (request) => {
    const { client, user } = await requireUser(request);
    const id = z.uuid().parse(params.id);
    const { data, error } = await client
      .from("notification_events")
      .select("*")
      .eq("user_id", user.id)
      .eq("id", id)
      .maybeSingle();
    if (error) databaseError(error);
    if (!data) throw new HttpError(404, "notification_not_found");
    const [deliveries, sources] = await Promise.all([
      client
        .from("notification_deliveries")
        .select("*")
        .eq("user_id", user.id)
        .eq("event_id", id)
        .limit(2),
      client
        .from("notification_event_sources")
        .select("domain_event_id")
        .eq("user_id", user.id)
        .eq("notification_id", id)
        .order("domain_event_id")
        .limit(101),
    ]);
    if (deliveries.error) databaseError(deliveries.error);
    if (sources.error) databaseError(sources.error);
    return json({
      notification: data,
      deliveries: deliveries.data,
      sources: sources.data?.slice(0, 100),
      moreSources: (sources.data?.length ?? 0) > 100,
    });
  })(request);
}
