import { z } from "zod";
import { requireUser } from "../../../../../../server/session";
import { databaseError, endpoint, json } from "../../../../../../server/http";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const params = await context.params;
  return endpoint(async (request) => {
    const { client } = await requireUser(request, true);
    const id = z.uuid().parse(params.id);
    const { data, error } = await client.rpc("retry_notification_delivery", {
      p_id: id,
    });
    if (error) databaseError(error);
    return json({ retryQueued: data }, 202);
  })(request);
}
