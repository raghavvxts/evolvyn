import { randomBytes } from "node:crypto";
import { z } from "zod";
import { destinationInput } from "../../../../../domains/notifications/schemas";
import { tokenHash } from "../../../../../domains/notifications/telegram";
import { requireUser } from "../../../../../server/session";
import {
  databaseError,
  endpoint,
  json,
  readJson,
} from "../../../../../server/http";
type Context = { params: Promise<{ channel: string }> };
export async function GET(request: Request, context: Context) {
  const { channel } = await context.params;
  return endpoint(async (request) => {
    const { client, user } = await requireUser(request);
    const name = z.enum(["email", "telegram"]).parse(channel);
    const { data, error } = await client
      .from("notification_destinations")
      .select("*")
      .eq("user_id", user.id)
      .eq("channel", name)
      .maybeSingle();
    if (error) databaseError(error);
    return json({
      destination: data ?? { channel: name, version: 0, address: null },
    });
  })(request);
}
async function change(request: Request, context: Context, unlink: boolean) {
  const { channel } = await context.params;
  return endpoint(async (request) => {
    const { client } = await requireUser(request, true);
    const name = z.enum(["email", "telegram"]).parse(channel);
    const input = await readJson(request, destinationInput);
    const code =
      !unlink && name === "telegram"
        ? randomBytes(32).toString("base64url")
        : null;
    const { data, error } = await client
      .rpc("set_notification_destination", {
        p_channel: name,
        p_expected_version: input.expectedVersion,
        p_action: unlink
          ? "unlink"
          : name === "email"
            ? "bind_email"
            : "link_telegram",
        p_token_hash: code ? tokenHash(code) : null,
      })
      .single();
    if (error) databaseError(error);
    return json({
      destination: data,
      ...(code
        ? {
            linkingCode: code,
            command: `/start ${code}`,
            expiresInSeconds: 600,
          }
        : {}),
    });
  })(request);
}
export const POST = (request: Request, context: Context) =>
  change(request, context, false);
export const DELETE = (request: Request, context: Context) =>
  change(request, context, true);
