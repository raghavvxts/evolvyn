import { z } from "zod";
import { HttpError } from "./http";
const cursorSchema = z
  .object({ at: z.iso.datetime({ offset: true }), id: z.uuid() })
  .strict();
export function parsePagination(url: string) {
  const params = new URL(url).searchParams;
  const limit = z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .parse(params.get("limit") ?? 25);
  const raw = params.get("cursor");
  if (!raw) return { limit, cursor: null };
  if (raw.length > 512 || !/^[A-Za-z0-9_-]+$/.test(raw))
    throw new HttpError(400, "invalid_cursor");
  try {
    return {
      limit,
      cursor: cursorSchema.parse(
        JSON.parse(Buffer.from(raw, "base64url").toString("utf8")),
      ),
    };
  } catch {
    throw new HttpError(400, "invalid_cursor");
  }
}
export function encodeCursor(row: { created_at: string; id: string }): string {
  return Buffer.from(
    JSON.stringify({ at: row.created_at, id: row.id }),
  ).toString("base64url");
}
