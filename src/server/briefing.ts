import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { briefingItemSchema } from "../modules/briefing/model";
import { requireUser } from "./session";
import { databaseError, HttpError, json, readJson } from "./http";
import { encodeCursor, parsePagination } from "./pagination";
export async function listBriefingItems(request: Request) {
  const { client, user } = await requireUser(request);
  const { limit, cursor } = parsePagination(request.url);
  let query = client
    .from("resources")
    .select("id,settings,created_at,updated_at")
    .eq("user_id", user.id)
    .eq("module_id", "briefing")
    .eq("source", "manual-briefing")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (cursor)
    query = query.or(
      `created_at.lt.${cursor.at},and(created_at.eq.${cursor.at},id.lt.${cursor.id})`,
    );
  const { data, error } = await query;
  if (error) databaseError(error);
  const items = (data ?? []).slice(0, limit);
  const last = items.at(-1);
  return json({
    items,
    nextCursor: data && data.length > limit && last ? encodeCursor(last) : null,
  });
}
export async function saveBriefingItem(request: Request, id?: string) {
  const { client, user } = await requireUser(request, true);
  const body = await readJson(
    request,
    z
      .object({
        item: briefingItemSchema,
        expectedUpdatedAt: z.iso.datetime({ offset: true }).optional(),
      })
      .strict(),
  );
  if (id) {
    z.uuid().parse(id);
    if (!body.expectedUpdatedAt) throw new HttpError(400, "version_required");
    const { data, error } = await client
      .from("resources")
      .update({ settings: body.item })
      .eq("user_id", user.id)
      .eq("module_id", "briefing")
      .eq("source", "manual-briefing")
      .eq("id", id)
      .eq("updated_at", body.expectedUpdatedAt)
      .select("id,settings,created_at,updated_at")
      .maybeSingle();
    if (error) databaseError(error);
    if (!data) throw new HttpError(409, "version_conflict");
    return json({ item: data });
  }
  const { data, error } = await client
    .from("resources")
    .insert({
      user_id: user.id,
      module_id: "briefing",
      source: "manual-briefing",
      external_id: randomUUID(),
      settings: body.item,
    })
    .select("id,settings,created_at,updated_at")
    .single();
  if (error) databaseError(error);
  return json({ item: data }, 201);
}
export async function deleteBriefingItem(request: Request, id: string) {
  const { client, user } = await requireUser(request, true);
  z.uuid().parse(id);
  const { expectedUpdatedAt } = await readJson(
    request,
    z.object({ expectedUpdatedAt: z.iso.datetime({ offset: true }) }).strict(),
  );
  const { data, error } = await client
    .from("resources")
    .delete()
    .eq("user_id", user.id)
    .eq("module_id", "briefing")
    .eq("source", "manual-briefing")
    .eq("id", id)
    .eq("updated_at", expectedUpdatedAt)
    .select("id")
    .maybeSingle();
  if (error) databaseError(error);
  if (!data) throw new HttpError(409, "version_conflict");
  return json({ status: "deleted" });
}
