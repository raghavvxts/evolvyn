import { z } from "zod";
import type {
  NotificationMessage,
  NotificationProvider,
} from "../core/services";
export interface ConsumptionLease {
  id: string;
  lease_token: string;
}
export interface DomainEventStore {
  claim(): Promise<ConsumptionLease | null>;
  finish(
    row: ConsumptionLease,
    success: boolean,
    errorCode?: string,
  ): Promise<boolean>;
}
export async function processNextDomainEvent(
  store: DomainEventStore,
): Promise<"idle" | "completed" | "lease_lost"> {
  const row = await store.claim();
  if (!row) return "idle";
  let finished: boolean;
  try {
    finished = await store.finish(row, true);
  } catch {
    finished = await store.finish(row, false, "consumer_failed");
  }
  return finished ? "completed" : "lease_lost";
}
export interface DeliveryLease extends ConsumptionLease {
  user_id: string;
  event_id: string | null;
  digest_id: string | null;
  destination: {
    id: string;
    version: number;
    channel: "telegram" | "email";
    address: string;
  };
  module_id: string;
  channel: "telegram" | "email";
  idempotency_key: string;
  title: string;
  body: string;
  severity: NotificationMessage["severity"];
}
export interface DeliveryCompletion {
  outcome:
    "accepted" | "delivered" | "failed" | "blocked" | "suppressed" | "deferred";
  providerId: string | null;
  errorCode: string | null;
  retryable: boolean;
  retryAfterSeconds: number;
}
export type NotificationAuthorization =
  | { action: "send" }
  | { action: "defer"; reason: string; notBefore: string }
  | { action: "block" | "suppress"; reason: string };
export interface NotificationOutboxStore {
  claim(): Promise<DeliveryLease | null>;
  authorize(row: DeliveryLease): Promise<NotificationAuthorization>;
  finish(row: DeliveryLease, completion: DeliveryCompletion): Promise<boolean>;
}
export class NotificationDeliveryError extends Error {
  constructor(
    public retryable: boolean,
    public retryAfterSeconds = 0,
    public uncertain = false,
  ) {
    super("Notification provider unavailable");
  }
}
const receiptSchema = z.object({
  status: z.enum(["accepted", "delivered"]),
  providerId: z.string().trim().min(1).max(512),
});
export async function processNextNotification(
  store: NotificationOutboxStore,
  providers: ReadonlyMap<
    "telegram" | "email",
    NotificationProvider
  > = new Map(),
  timeoutMs = 5000,
): Promise<"idle" | "completed" | "lease_lost"> {
  const row = await store.claim();
  if (!row) return "idle";
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let completion: DeliveryCompletion;
  let requestStarted = false;
  try {
    const provider = providers.get(row.channel);
    if (!provider)
      completion = {
        outcome: "blocked",
        providerId: null,
        errorCode: "provider_not_configured",
        retryable: false,
        retryAfterSeconds: 0,
      };
    else if (provider.getCapabilities().channel !== row.channel)
      completion = {
        outcome: "blocked",
        providerId: null,
        errorCode: "provider_channel_mismatch",
        retryable: false,
        retryAfterSeconds: 0,
      };
    else {
      const authorization = await store.authorize(row);
      if (authorization.action !== "send") {
        const delay =
          authorization.action === "defer"
            ? Math.min(
                86400,
                Math.max(
                  1,
                  Math.ceil(
                    (Date.parse(authorization.notBefore) - Date.now()) / 1000,
                  ),
                ),
              )
            : 0;
        completion = {
          outcome:
            authorization.action === "defer"
              ? "deferred"
              : authorization.action === "block"
                ? "blocked"
                : "suppressed",
          providerId: null,
          errorCode: authorization.reason,
          retryable: false,
          retryAfterSeconds: Number.isFinite(delay) ? delay : 300,
        };
      } else {
        requestStarted = true;
        const receipt = receiptSchema.parse(
          await Promise.race([
            provider.send(
              {
                eventId: row.event_id ?? row.digest_id!,
                kind: row.digest_id ? "digest" : "alert",
                destination: row.destination,
                userId: row.user_id,
                moduleId: row.module_id,
                severity: row.severity,
                title: row.title,
                text: row.body,
              },
              row.idempotency_key,
              controller.signal,
            ),
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => {
                controller.abort();
                reject(new Error("timeout"));
              }, timeoutMs);
            }),
          ]),
        );
        completion = {
          outcome: receipt.status,
          providerId: receipt.providerId,
          errorCode: null,
          retryable: false,
          retryAfterSeconds: 0,
        };
      }
    }
  } catch (error) {
    const retryAfter =
      error instanceof NotificationDeliveryError &&
      Number.isFinite(error.retryAfterSeconds)
        ? Math.min(86400, Math.max(0, Math.ceil(error.retryAfterSeconds)))
        : 0;
    const uncertain =
      requestStarted &&
      (controller.signal.aborted ||
        !(error instanceof NotificationDeliveryError) ||
        error.uncertain);
    completion = {
      outcome: uncertain ? "blocked" : "failed",
      providerId: null,
      errorCode: uncertain ? "delivery_uncertain" : "provider_error",
      retryable:
        !uncertain &&
        (error instanceof NotificationDeliveryError ? error.retryable : true),
      retryAfterSeconds: retryAfter,
    };
  } finally {
    if (timer) clearTimeout(timer);
    controller.abort();
  }
  return (await store.finish(row, completion)) ? "completed" : "lease_lost";
}
