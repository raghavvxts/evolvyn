import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  careerSchema,
  defaultPreferences,
  shoppingSchema,
  type MemoryCollection,
} from "../domains/personal-context/schemas";
import { databaseError, HttpError, json } from "./http";
import { encodeCursor, parsePagination } from "./pagination";
const profileRowSchema = z.object({
  version: z.number().int(),
  epoch: z.number().int(),
  career: careerSchema,
  shopping: shoppingSchema,
  memory_enabled: z.boolean(),
  personalization_enabled: z.boolean(),
});
export function profileResponse(row: unknown) {
  const value = profileRowSchema.parse(row);
  return {
    schemaVersion: 1,
    version: value.version,
    epoch: value.epoch,
    career: value.career,
    shopping: value.shopping,
    memory: {
      enabled: value.memory_enabled,
      personalizationEnabled: value.personalization_enabled,
    },
  };
}
export async function readPreferences(client: SupabaseClient, userId: string) {
  const { data, error } = await client
    .from("personal_preferences")
    .select(
      "version,epoch,career,shopping,memory_enabled,personalization_enabled",
    )
    .eq("user_id", userId)
    .maybeSingle();
  if (error) databaseError(error);
  return data ? profileResponse(data) : defaultPreferences();
}
const pageSchema = z.object({
  evaluatedAt: z.string(),
  epoch: z.number().int(),
  preferences: z.unknown(),
  collection: z.string(),
  items: z
    .array(z.object({ id: z.uuid(), created_at: z.string() }).passthrough())
    .max(101),
});
export async function readMemoryPage(
  client: SupabaseClient,
  request: Request,
  collection: MemoryCollection,
  download = false,
) {
  const { limit, cursor } = parsePagination(request.url);
  const rawEpoch = new URL(request.url).searchParams.get("expectedEpoch");
  const epoch =
    rawEpoch === null
      ? null
      : z.coerce.number().int().min(0).max(2147483646).parse(rawEpoch);
  if (cursor && epoch === null)
    throw new HttpError(400, "export_epoch_required");
  const { data, error } = await client.rpc("export_personal_memory", {
    p_collection: collection,
    p_limit: limit,
    p_after_at: cursor?.at ?? null,
    p_after_id: cursor?.id ?? null,
    p_expected_epoch: epoch,
  });
  if (error) databaseError(error);
  const page = pageSchema.parse(data);
  const rows = page.items.slice(0, limit);
  const last = rows[rows.length - 1];
  const response = json({
    formatVersion: 1,
    evaluatedAt: page.evaluatedAt,
    collection,
    epoch: page.epoch,
    preferences: profileResponse(page.preferences),
    items: rows,
    nextCursor: page.items.length > limit && last ? encodeCursor(last) : null,
  });
  if (download)
    response.headers.set(
      "Content-Disposition",
      `attachment; filename="evolvyn-memory-${collection}.json"`,
    );
  return response;
}
export const memoryTables = {
  records: "personal_memory_records",
  evidence: "personal_evidence",
  skills: "personal_skill_profile",
} as const;
