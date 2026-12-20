import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
export function tokenHash(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}
export function verifyTelegramSecret(
  received: string | null,
  expected: string,
): boolean {
  const a = Buffer.from(received ?? "");
  const b = Buffer.from(expected);
  return b.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}
export const telegramUpdateSchema = z.object({
  update_id: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  message: z
    .object({
      text: z.string().max(4096).optional(),
      chat: z.object({
        id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
        type: z.literal("private"),
      }),
      from: z.object({
        id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
        is_bot: z.literal(false),
      }),
    })
    .optional(),
});
export function telegramLink(update: unknown) {
  const parsed = telegramUpdateSchema.safeParse(update);
  if (!parsed.success || !parsed.data.message) return null;
  const { message, update_id } = parsed.data;
  const code = /^\/start ([A-Za-z0-9_-]{43})$/.exec(message.text ?? "")?.[1];
  if (!code || message.chat.id !== message.from.id) return null;
  return {
    updateId: update_id,
    tokenHash: tokenHash(code),
    chatId: String(message.chat.id),
  };
}
