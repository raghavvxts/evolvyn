import { requireUser } from "../../../../server/session";
import { databaseError, endpoint, json } from "../../../../server/http";
import { encodeCursor, parsePagination } from "../../../../server/pagination";
export const GET = endpoint(async (request) => {
  const { client, user } = await requireUser(request);
  const { limit, cursor } = parsePagination(request.url);
  let query = client
    .from("jobs")
    .select(
      "id,module_id,status,attempts,max_attempts,available_at,created_at,last_error_code,parent_job_id",
    )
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
  return json({
    jobs: rows,
    nextCursor:
      data && data.length > limit ? encodeCursor(rows[rows.length - 1]!) : null,
  });
});
