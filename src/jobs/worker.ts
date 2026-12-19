import {
  executionEffectsSchema,
  type DomainEventInput,
  type ResultData,
} from "../core/events";
import { moduleRegistry } from "../modules/registry";
import type {
  ExecutionContext,
  ExecutionResult,
  ModuleConfig,
} from "../core/module";
export interface ClaimedJob {
  id: string;
  user_id: string;
  module_id: string;
  lease_token: string;
  effect_key: string;
  config_snapshot: unknown;
}
export type Completion = {
  outcome:
    "succeeded" | "failed" | "timed_out" | "setup_required" | "cancelled";
  summary: string | null;
  errorCode: string | null;
  data?: ResultData;
  events?: DomainEventInput[];
};
export interface JobStore {
  claim(): Promise<ClaimedJob | null>;
  isEnabled(job: ClaimedJob): Promise<boolean>;
  complete(job: ClaimedJob, completion: Completion): Promise<boolean>;
}
export type ModuleHandler = (
  context: ExecutionContext,
  config: ModuleConfig,
) => Promise<ExecutionResult>;
export function createModuleExecutor(
  handlers: ReadonlyMap<string, ModuleHandler> = new Map(),
) {
  return async (
    job: ClaimedJob,
    signal: AbortSignal,
  ): Promise<ExecutionResult> => {
    const module = moduleRegistry.get(job.module_id);
    if (!module)
      return { status: "setup_required", summary: "Module not registered" };
    return module.execute(
      {
        userId: job.user_id,
        jobId: job.id,
        idempotencyKey: job.effect_key,
        signal,
      },
      job.config_snapshot,
      {
        execute: async (id, context, config) => {
          const handler = handlers.get(id);
          return handler
            ? handler(context, config)
            : {
                status: "setup_required",
                summary: "Module integration is not configured",
              };
        },
      },
    );
  };
}
export async function processNextJob(
  store: JobStore,
  execute = createModuleExecutor(),
  timeoutMs = 8000,
): Promise<"idle" | "completed" | "lease_lost"> {
  const job = await store.claim();
  if (!job) return "idle";
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let completion: Completion;
  try {
    if (!(await store.isEnabled(job)))
      completion = {
        outcome: "cancelled",
        summary: "Module disabled",
        errorCode: "module_disabled",
      };
    else {
      const result = await Promise.race([
        execute(job, controller.signal),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new Error("execution_timeout"));
          }, timeoutMs);
        }),
      ]);
      const effects = executionEffectsSchema.parse({
        data: result.data ?? {},
        events: result.events ?? [],
      });
      if (
        result.status !== "succeeded" &&
        (Object.keys(effects.data).length || effects.events.length)
      )
        throw new Error("Invalid unsuccessful effects");
      completion = {
        ...(result.status === "succeeded" ? effects : {}),
        outcome: result.status === "disabled" ? "cancelled" : result.status,
        summary: result.summary.slice(0, 2000),
        errorCode:
          result.status === "setup_required"
            ? "integration_not_configured"
            : null,
      };
    }
  } catch {
    completion = {
      outcome: controller.signal.aborted ? "timed_out" : "failed",
      summary: null,
      errorCode: controller.signal.aborted
        ? "execution_timeout"
        : "execution_failed",
    };
  } finally {
    if (timer) clearTimeout(timer);
    controller.abort();
  }
  return (await store.complete(job, completion)) ? "completed" : "lease_lost";
}
