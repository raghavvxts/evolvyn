import { z } from "zod";
import type { DomainEventInput, ResultData } from "./events";
export const moduleConfigSchema = z
  .object({
    enabled: z.boolean().default(false),
    schedule: z
      .object({
        intervalMinutes: z.number().int().min(5).max(525600),
        timeZone: z.string().refine((value) => {
          try {
            new Intl.DateTimeFormat("en", { timeZone: value });
            return true;
          } catch {
            return false;
          }
        }, "Invalid IANA time zone"),
      })
      .optional(),
    notifications: z
      .object({ telegram: z.boolean(), email: z.boolean() })
      .default({ telegram: false, email: false }),
  })
  .strict();
export type ModuleConfig = z.infer<typeof moduleConfigSchema>;
export type ExecutionResult = {
  status: "succeeded" | "disabled" | "setup_required";
  summary: string;
  data?: ResultData;
  events?: DomainEventInput[];
};
export interface ExecutionContext {
  userId: string;
  jobId: string;
  signal: AbortSignal;
  idempotencyKey: string;
}
export interface HistoryEntry {
  id: string;
  startedAt: string;
  status: string;
}
export interface ModuleServices {
  execute(
    moduleId: string,
    context: ExecutionContext,
    config: ModuleConfig,
  ): Promise<ExecutionResult>;
  getStatus(
    userId: string,
    moduleId: string,
  ): Promise<{ health: "healthy" | "degraded" | "setup_required" }>;
  getHistory(
    userId: string,
    moduleId: string,
    cursor?: string,
  ): Promise<HistoryEntry[]>;
}
export interface AutomationModule {
  id: string;
  name: string;
  purpose: string;
  register(): { id: string; name: string; purpose: string };
  getConfigSchema(): typeof moduleConfigSchema;
  validateConfig(input: unknown): ModuleConfig;
  execute(
    context: ExecutionContext,
    input: unknown,
    services: Pick<ModuleServices, "execute">,
  ): Promise<ExecutionResult>;
  getStatus(
    userId: string,
    services: ModuleServices,
  ): ReturnType<ModuleServices["getStatus"]>;
  getHistory(
    userId: string,
    services: ModuleServices,
    cursor?: string,
  ): Promise<HistoryEntry[]>;
}
export function defineModule(
  id: string,
  name: string,
  purpose: string,
): AutomationModule {
  return {
    id,
    name,
    purpose,
    register: () => ({ id, name, purpose }),
    getConfigSchema: () => moduleConfigSchema,
    validateConfig: (input) => moduleConfigSchema.parse(input),
    async execute(context, input, services) {
      const config = moduleConfigSchema.parse(input);
      if (!config.enabled)
        return { status: "disabled", summary: "Module disabled" };
      context.signal.throwIfAborted();
      return services.execute(id, context, config);
    },
    getStatus: (userId, services) => services.getStatus(userId, id),
    getHistory: (userId, services, cursor) =>
      services.getHistory(userId, id, cursor),
  };
}
