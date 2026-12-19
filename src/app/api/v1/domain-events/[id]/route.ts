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
      .from("domain_events")
      .select("*")
      .eq("user_id", user.id)
      .eq("id", id)
      .maybeSingle();
    if (error) databaseError(error);
    if (!data) throw new HttpError(404, "outbox_not_found");
    return json({ event: data });
  })(request);
}
