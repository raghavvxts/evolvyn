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
    const row = await client
      .from("notification_deliveries")
      .select("*")
      .eq("user_id", user.id)
      .eq("id", id)
      .maybeSingle();
    if (row.error) databaseError(row.error);
    if (!row.data) throw new HttpError(404, "outbox_not_found");
    const attempts = await client
      .from("notification_delivery_attempts")
      .select("*")
      .eq("user_id", user.id)
      .eq("delivery_id", id)
      .order("attempt", { ascending: false })
      .limit(21);
    if (attempts.error) databaseError(attempts.error);
    const membership = await client
      .from("notification_digest_items")
      .select("digest_id")
      .eq("user_id", user.id)
      .eq("delivery_id", id)
      .maybeSingle();
    if (membership.error) databaseError(membership.error);
    return json({
      item: row.data,
      attempts: attempts.data?.slice(0, 20),
      moreAttempts: (attempts.data?.length ?? 0) > 20,
      digestId: row.data.digest_id ?? membership.data?.digest_id ?? null,
    });
  })(request);
}
