import { z } from "zod";
import type {
  Delivery,
  NotificationMessage,
  NotificationProvider,
} from "../../core/services";
import { NotificationDeliveryError } from "../worker";
import { providerRequest, retryAfter, type ProviderFetch } from "./http";
const configSchema = z.strictObject({
  apiKey: z.string().min(1),
  from: z.email(),
  replyTo: z.email().optional(),
});
// Transport implementation only: production activation also requires a durable
// payload/idempotency-window journal, quota reservations, unsubscribe and live tests.
export class ResendProvider implements NotificationProvider {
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
    return { channel: "email" as const, html: false, acknowledgements: false };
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
      message.destination.channel !== "email" ||
      !z.email().safeParse(message.destination.address).success ||
      !/^[A-Za-z0-9._:-]{1,256}$/.test(key)
    )
      throw new NotificationDeliveryError(false);
    const subject = message.title.replace(/[\r\n]/g, " ").trim();
    if (!subject || subject.length > 200 || message.text.length > 10000)
      throw new NotificationDeliveryError(false);
    const response = await providerRequest(
      this.fetcher,
      "https://api.resend.com/emails",
      {
        method: "POST",
        signal,
        headers: {
          authorization: `Bearer ${this.config.apiKey}`,
          "content-type": "application/json",
          "idempotency-key": key,
        },
        body: JSON.stringify({
          from: this.config.from,
          to: [message.destination.address],
          subject,
          text: message.text,
          ...(this.config.replyTo ? { reply_to: this.config.replyTo } : {}),
        }),
      },
    );
    if (response.status >= 200 && response.status < 300) {
      const receipt = z.object({ id: z.uuid() }).safeParse(response.data);
      if (!receipt.success) throw new NotificationDeliveryError(false, 0, true);
      return { id: key, status: "accepted", providerId: receipt.data.id };
    }
    if (response.status === 429)
      throw new NotificationDeliveryError(true, retryAfter(response.headers));
    // No retry across an unknown acceptance/window until the durable journal exists.
    if (response.status >= 500)
      throw new NotificationDeliveryError(false, 0, true);
    throw new NotificationDeliveryError(false);
  }
}
