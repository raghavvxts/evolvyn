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
  const { id } = await context.params;
  return endpoint(async (request) => {
    const { client, user } = await requireUser(request);
    const key = z.uuid().parse(id);
    const batch = await client
      .from("notification_digests")
      .select("*")
      .eq("user_id", user.id)
      .eq("id", key)
      .maybeSingle();
    if (batch.error) databaseError(batch.error);
    if (!batch.data) throw new HttpError(404, "outbox_not_found");
    const items = await client
      .from("notification_digest_items")
      .select("delivery_id,ordinal")
      .eq("user_id", user.id)
      .eq("digest_id", key)
      .order("ordinal")
      .limit(10);
    if (items.error) databaseError(items.error);
    return json({ digest: batch.data, items: items.data });
  })(request);
}
