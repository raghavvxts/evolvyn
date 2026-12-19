import { memoryCollectionSchema } from "../../../../../domains/personal-context/schemas";
import { requireUser } from "../../../../../server/session";
import { endpoint } from "../../../../../server/http";
import { readMemoryPage } from "../../../../../server/personal-context";
export const GET = endpoint(async (request) => {
  const { client } = await requireUser(request);
  const collection = memoryCollectionSchema.parse(
    new URL(request.url).searchParams.get("collection") ?? "records",
  );
  return readMemoryPage(client, request, collection, true);
});
