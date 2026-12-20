import { z } from "zod";
import type {
  Delivery,
  NotificationMessage,
  NotificationProvider,
} from "../../core/services";
import { NotificationDeliveryError } from "../worker";
import { providerRequest, type ProviderFetch } from "./http";
const configSchema = z.strictObject({
  token: z.string().regex(/^\d+:[A-Za-z0-9_-]+$/),
});
const responseSchema = z.object({
  ok: z.boolean(),
  result: z
    .object({
      message_id: z.number().int().nonnegative(),
      chat: z.object({ id: z.number().int().safe() }),
    })
    .optional(),
  error_code: z.number().int().optional(),
  parameters: z
    .object({ retry_after: z.number().int().nonnegative().optional() })
    .optional(),
});
export class TelegramProvider implements NotificationProvider {
  private config: z.infer<typeof configSchema>;
  constructor(
    config: unknown,
    private fetcher: ProviderFetch = fetch,
  ) {
    this.config = configSchema.parse(config);
  }
  validateConfig(input: unknown) {
    return configSchema.safeParse(input).success;
  }
  getCapabilities() {
    return {
      channel: "telegram" as const,
      html: false,
      acknowledgements: false,
    };
  }
  async getDeliveryStatus(id: string): Promise<Delivery> {
    return { id, status: "unknown" };
  }
  async retry(): Promise<Delivery> {
    throw new NotificationDeliveryError(false);
  }
  async send(
    message: NotificationMessage,
    key: string,
    signal: AbortSignal,
  ): Promise<Delivery> {
    if (
      message.destination.channel !== "telegram" ||
      !/^[1-9]\d{0,15}$/.test(message.destination.address)
    )
      throw new NotificationDeliveryError(false);
    const text = `${message.title}\n\n${message.text}`;
    if (
      !text.trim() ||
      text.length > 4096 ||
      !/^[A-Za-z0-9._:-]{1,256}$/.test(key)
    )
      throw new NotificationDeliveryError(false);
    const response = await providerRequest(
      this.fetcher,
      `https://api.telegram.org/bot${this.config.token}/sendMessage`,
      {
        method: "POST",
        signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: message.destination.address,
          text,
          link_preview_options: { is_disabled: true },
          protect_content: true,
        }),
      },
    );
    const parsed = responseSchema.safeParse(response.data);
    if (!parsed.success) throw new NotificationDeliveryError(false, 0, true);
    const data = parsed.data;
    if (
      response.status >= 200 &&
      response.status < 300 &&
      data.ok &&
      data.result
    ) {
      if (String(data.result.chat.id) !== message.destination.address)
        throw new NotificationDeliveryError(false, 0, true);
      return {
        id: key,
        status: "accepted",
        providerId: `${data.result.chat.id}:${data.result.message_id}`,
      };
    }
    if (!data.ok && data.error_code === 429)
      throw new NotificationDeliveryError(
        true,
        Math.min(86400, data.parameters?.retry_after ?? 60),
      );
    if (response.status >= 500 || data.ok)
      throw new NotificationDeliveryError(false, 0, true);
    throw new NotificationDeliveryError(false);
  }
}
