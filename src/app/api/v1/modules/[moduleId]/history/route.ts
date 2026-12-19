import { moduleRegistry } from "../../../../../../modules/registry";
import { requireUser } from "../../../../../../server/session";
import {
  databaseError,
  endpoint,
  HttpError,
  json,
} from "../../../../../../server/http";
import {
  encodeCursor,
  parsePagination,
} from "../../../../../../server/pagination";
export async function GET(
  request: Request,
  context: { params: Promise<{ moduleId: string }> },
) {
  const { moduleId } = await context.params;
  return endpoint(async (request) => {
    const { client, user } = await requireUser(request);
    if (!moduleRegistry.has(moduleId))
      throw new HttpError(404, "module_not_found");
    const { limit, cursor } = parsePagination(request.url);
    let query = client
      .from("executions")
      .select(
        "id,job_id,attempt,status,started_at,finished_at,error_code,summary",
      )
      .eq("user_id", user.id)
      .eq("module_id", moduleId)
      .order("started_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit + 1);
    if (cursor)
      query = query.or(
        `started_at.lt.${cursor.at},and(started_at.eq.${cursor.at},id.lt.${cursor.id})`,
      );
    const { data, error } = await query;
    if (error) databaseError(error);
    const rows = (data ?? []).slice(0, limit);
    const last = rows[rows.length - 1];
    return json({
      executions: rows,
      nextCursor:
        data && data.length > limit && last
          ? encodeCursor({ created_at: last.started_at, id: last.id })
          : null,
    });
  })(request);
}
