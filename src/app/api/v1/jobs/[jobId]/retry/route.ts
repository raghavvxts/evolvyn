import { z } from "zod";
import { requireUser } from "../../../../../../server/session";
import { databaseError, endpoint, json } from "../../../../../../server/http";
export async function POST(
  request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await context.params;
  return endpoint(async (request) => {
    const { client } = await requireUser(request, true);
    const id = z.uuid().parse(jobId);
    const { data, error } = await client.rpc("retry_module_job", {
      p_job_id: id,
    });
    if (error) databaseError(error);
    return json({ jobId: data }, 202);
  })(request);
}
