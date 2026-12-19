import { memoryCollectionSchema } from "../../../../../domains/personal-context/schemas";
import { requireUser } from "../../../../../server/session";
import { endpoint } from "../../../../../server/http";
import { readMemoryPage } from "../../../../../server/personal-context";
export async function GET(
  request: Request,
  context: { params: Promise<{ collection: string }> },
) {
  const params = await context.params;
  return endpoint(async (request) => {
    const { client } = await requireUser(request);
    return readMemoryPage(
      client,
      request,
      memoryCollectionSchema.parse(params.collection),
    );
  })(request);
}
