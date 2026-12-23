import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ModuleHandler } from "../../jobs/worker";
import { briefingItemSchema, buildBriefing } from "./model";
export function createBriefingHandler(client: SupabaseClient): ModuleHandler {
  return async (context) => {
    context.signal.throwIfAborted();
    const { data, error } = await client
      .from("resources")
      .select("id,settings,updated_at")
      .eq("user_id", context.userId)
      .eq("module_id", "briefing")
      .eq("source", "manual-briefing")
      .eq("settings->>done", "false")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100)
      .abortSignal(context.signal);
    if (error) throw new Error("briefing_source_unavailable");
    const rows = (data ?? []).map((r) => ({
      ...r,
      settings: briefingItemSchema.parse(r.settings),
    }));
    const result = buildBriefing(rows, new Date());
    return {
      status: "succeeded",
      ...result,
      events: [
        {
          key: "daily-briefing",
          type: "module.finding",
          version: 1,
          correlationKey: `briefing:${createHash("sha256").update(context.idempotencyKey).digest("hex")}`,
          payload: {
            subject: "Your daily briefing",
            details: result.summary,
            severity: "informational",
            notify: true,
          },
        },
      ],
    };
  };
}
