import { z } from "zod";
import { requireUser } from "../../../../../../server/session";
import { databaseError, endpoint, json } from "../../../../../../server/http";
import {
  encodeCursor,
  parsePagination,
} from "../../../../../../server/pagination";
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return endpoint(async (request) => {
    const { client, user } = await requireUser(request);
    const key = z.uuid().parse(id);
    const { limit, cursor } = parsePagination(request.url);
    let query = client
      .from("notification_delivery_attempts")
      .select("*")
      .eq("user_id", user.id)
      .eq("delivery_id", key)
      .order("started_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit + 1);
    if (cursor)
      query = query.or(
        `started_at.lt.${cursor.at},and(started_at.eq.${cursor.at},id.lt.${cursor.id})`,
      );
    const { data, error } = await query;
    if (error) databaseError(error);
    const items = (data ?? []).slice(0, limit);
    const last = items.at(-1);
    return json({
      attempts: items,
      nextCursor:
        data && data.length > limit && last
          ? encodeCursor({ created_at: last.started_at, id: last.id })
          : null,
    });
  })(request);
}
