import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ConsumptionLease,
  DeliveryCompletion,
  DeliveryLease,
  DomainEventStore,
  NotificationOutboxStore,
} from "../notifications/worker";
import { databaseError } from "./http";
const leaseSchema = z.object({ id: z.uuid(), lease_token: z.uuid() });
const deliverySchema = leaseSchema.extend({
  user_id: z.uuid(),
  event_id: z.uuid(),
  module_id: z.string(),
  channel: z.enum(["telegram", "email"]),
  idempotency_key: z.string().min(1),
  title: z.string(),
  body: z.string(),
  severity: z.enum(["informational", "low", "medium", "high", "critical"]),
});
export class SupabaseDomainEventStore implements DomainEventStore {
  constructor(private client: SupabaseClient) {}
  async claim(): Promise<ConsumptionLease | null> {
    const { data, error } = await this.client.rpc("claim_domain_consumptions", {
      p_limit: 1,
      p_lease_seconds: 60,
    });
    if (error) databaseError(error);
    return z.array(leaseSchema).max(1).parse(data)[0] ?? null;
  }
  async finish(
    row: ConsumptionLease,
    success: boolean,
    errorCode?: string,
  ): Promise<boolean> {
    const { data, error } = await this.client.rpc("finish_domain_consumption", {
      p_id: row.id,
      p_token: row.lease_token,
      p_success: success,
      p_error_code: errorCode ?? null,
    });
    if (error) databaseError(error);
    return z.boolean().parse(data);
  }
}
export class SupabaseNotificationOutboxStore implements NotificationOutboxStore {
  constructor(private client: SupabaseClient) {}
  async claim(): Promise<DeliveryLease | null> {
    const { data, error } = await this.client.rpc(
      "claim_notification_deliveries",
      { p_limit: 1, p_lease_seconds: 60 },
    );
    if (error) databaseError(error);
    return z.array(deliverySchema).max(1).parse(data)[0] ?? null;
  }
  async authorize(row: DeliveryLease): Promise<boolean> {
    const { data, error } = await this.client.rpc(
      "authorize_notification_delivery",
      { p_id: row.id, p_token: row.lease_token },
    );
    if (error) databaseError(error);
    return z.boolean().parse(data);
  }
  async finish(
    row: DeliveryLease,
    completion: DeliveryCompletion,
  ): Promise<boolean> {
    const { data, error } = await this.client.rpc(
      "finish_notification_delivery",
      {
        p_id: row.id,
        p_token: row.lease_token,
        p_outcome: completion.outcome,
        p_provider_id: completion.providerId,
        p_error_code: completion.errorCode,
        p_retryable: completion.retryable,
        p_retry_after_seconds: completion.retryAfterSeconds,
      },
    );
    if (error) databaseError(error);
    return z.boolean().parse(data);
  }
}
