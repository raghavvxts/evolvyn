import type { z } from "zod";
export type Severity = "informational" | "low" | "medium" | "high" | "critical";
export interface NotificationMessage {
  eventId: string;
  kind: "alert" | "digest";
  destination: {
    id: string;
    version: number;
    channel: "telegram" | "email";
    address: string;
  };
  userId: string;
  moduleId: string;
  severity: Severity;
  title: string;
  text: string;
  url?: string;
}
export interface Delivery {
  id: string;
  status:
    | "pending"
    | "accepted"
    | "delivered"
    | "failed"
    | "blocked"
    | "suppressed"
    | "unknown";
  providerId?: string;
}
export interface NotificationProvider {
  send(
    message: NotificationMessage,
    idempotencyKey: string,
    signal: AbortSignal,
  ): Promise<Delivery>;
  validateConfig(input: unknown): boolean;
  getDeliveryStatus(id: string): Promise<Delivery>;
  retry(deliveryId: string): Promise<Delivery>;
  getCapabilities(): {
    channel: "telegram" | "email";
    html: boolean;
    acknowledgements: boolean;
  };
}
export interface AIRequest {
  userId: string;
  moduleId: string;
  untrustedContent: string;
  maxOutputTokens: number;
  budgetMicros: number;
  signal: AbortSignal;
}
export interface AIResult<T> {
  data: T;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costMicros: number;
}
export interface AIProvider {
  id: string;
  generate<T>(request: AIRequest, schema: z.ZodType<T>): Promise<AIResult<T>>;
}
export interface IntegrationAdapter<T> {
  id: string;
  fetch(signal: AbortSignal): Promise<T>;
}
