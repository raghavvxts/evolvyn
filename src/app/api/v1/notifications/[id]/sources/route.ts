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
    const search = new URL(request.url).searchParams;
    const after =
      search.get("cursor") === null
        ? null
        : z.uuid().parse(search.get("cursor"));
    const limit = z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .parse(search.get("limit") ?? 25);
    const event = await client
      .from("notification_events")
      .select("id")
      .eq("user_id", user.id)
      .eq("id", id)
      .maybeSingle();
    if (event.error) databaseError(event.error);
    if (!event.data) throw new HttpError(404, "notification_not_found");
    let query = client
      .from("notification_event_sources")
      .select("domain_event_id")
      .eq("user_id", user.id)
      .eq("notification_id", id)
      .order("domain_event_id")
      .limit(limit + 1);
    if (after) query = query.gt("domain_event_id", after);
    const { data, error } = await query;
    if (error) databaseError(error);
    const rows = (data ?? []).slice(0, limit);
    return json({
      sources: rows,
      nextCursor:
        data && data.length > limit
          ? rows[rows.length - 1]!.domain_event_id
          : null,
    });
  })(request);
}
