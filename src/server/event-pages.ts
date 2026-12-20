import "server-only";
import { requireUser } from "./session";
import { databaseError, json } from "./http";
import { encodeCursor, parsePagination } from "./pagination";
const tables = {
  events: "domain_events",
  notifications: "notification_events",
  results: "module_results",
  digests: "notification_digests",
} as const;
export async function readEventPage(
  request: Request,
  kind: keyof typeof tables,
) {
  const { client, user } = await requireUser(request);
  const { limit, cursor } = parsePagination(request.url);
  let query = client
    .from(tables[kind])
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (cursor)
    query = query.or(
      `created_at.lt.${cursor.at},and(created_at.eq.${cursor.at},id.lt.${cursor.id})`,
    );
  const { data, error } = await query;
  if (error) databaseError(error);
  const rows = (data ?? []).slice(0, limit);
  const last = rows[rows.length - 1];
  return json({
    [kind]: rows,
    nextCursor: data && data.length > limit && last ? encodeCursor(last) : null,
  });
}
