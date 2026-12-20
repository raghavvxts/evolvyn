import { z } from "zod";
import {
  telegramLink,
  verifyTelegramSecret,
} from "../../../../domains/notifications/telegram";
import { getEnvironment } from "../../../../server/env";
import {
  databaseError,
  endpoint,
  HttpError,
  json,
  readJson,
} from "../../../../server/http";
import { createAdminClient } from "../../../../server/supabase";
export const POST = endpoint(async (request) => {
  const env = getEnvironment();
  if (!env.TELEGRAM_WEBHOOK_SECRET) throw new HttpError(503, "setup_required");
  if (
    !verifyTelegramSecret(
      request.headers.get("x-telegram-bot-api-secret-token"),
      env.TELEGRAM_WEBHOOK_SECRET,
    )
  )
    throw new HttpError(401, "unauthorized");
  const update = telegramLink(await readJson(request, z.unknown(), 16384));
  if (update) {
    const { error } = await createAdminClient().rpc("consume_telegram_link", {
      p_update_id: update.updateId,
      p_token_hash: update.tokenHash,
      p_chat_id: update.chatId,
    });
    if (error) databaseError(error);
  }
  // Do not reveal account/link validity; other bot commands are not implemented yet.
  return json({ ok: true });
});
