import { z } from "zod";
import {
  deleteMemoryItemSchema,
  memoryCollectionSchema,
  writeSchemas,
} from "../../../../../../domains/personal-context/schemas";
import { requireUser } from "../../../../../../server/session";
import {
  databaseError,
  endpoint,
  HttpError,
  json,
  readJson,
} from "../../../../../../server/http";
import { memoryTables } from "../../../../../../server/personal-context";
type Context = { params: Promise<{ collection: string; id: string }> };
export async function GET(request: Request, context: Context) {
  const params = await context.params;
  return endpoint(async (request) => {
    const { client, user } = await requireUser(request);
    const collection = memoryCollectionSchema.parse(params.collection);
    const id = z.uuid().parse(params.id);
    const { data, error } = await client
      .from(memoryTables[collection])
      .select("*")
      .eq("user_id", user.id)
      .eq("id", id)
      .maybeSingle();
    if (error) databaseError(error);
    if (!data) throw new HttpError(404, "memory_item_not_found");
    if (collection === "records") {
      const links = await client
        .from("personal_memory_evidence")
        .select("evidence_id")
        .eq("user_id", user.id)
        .eq("record_id", id)
        .limit(10);
      if (links.error) databaseError(links.error);
      return json({
        item: {
          ...data,
          evidence_ids: links.data?.map((row) => row.evidence_id) ?? [],
        },
      });
    }
    return json({ item: data });
  })(request);
}
export async function PUT(request: Request, context: Context) {
  const params = await context.params;
  return endpoint(async (request) => {
    const { client } = await requireUser(request, true);
    const collection = memoryCollectionSchema.parse(params.collection);
    const id = z.uuid().parse(params.id);
    const input = await readJson(
      request,
      writeSchemas[collection] as z.ZodType<
        z.infer<(typeof writeSchemas)[typeof collection]>
      >,
    );
    const { data, error } = await client.rpc("save_personal_memory", {
      p_collection: collection,
      p_id: id,
      p_expected_version: input.expectedVersion,
      p_expected_epoch: input.expectedEpoch,
      p_item: input.item,
    });
    if (error) databaseError(error);
    return json(data, input.expectedVersion === 0 ? 201 : 200);
  })(request);
}
export async function DELETE(request: Request, context: Context) {
  const params = await context.params;
  return endpoint(async (request) => {
    const { client } = await requireUser(request, true);
    const collection = memoryCollectionSchema.parse(params.collection);
    const id = z.uuid().parse(params.id);
    const input = await readJson(request, deleteMemoryItemSchema);
    const { data, error } = await client.rpc("delete_personal_memory", {
      p_collection: collection,
      p_id: id,
      p_expected_version: input.expectedVersion,
      p_expected_epoch: input.expectedEpoch,
    });
    if (error) databaseError(error);
    return json(data);
  })(request);
}
