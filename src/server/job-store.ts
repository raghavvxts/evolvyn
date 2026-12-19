import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClaimedJob, Completion, JobStore } from "../jobs/worker";
import { databaseError } from "./http";
const claimedJobSchema = z.object({
  id: z.uuid(),
  user_id: z.uuid(),
  module_id: z.string(),
  lease_token: z.uuid(),
  effect_key: z.string().min(1),
  config_snapshot: z.unknown(),
});
export class SupabaseJobStore implements JobStore {
  constructor(private client: SupabaseClient) {}
  async claim(): Promise<ClaimedJob | null> {
    const { data, error } = await this.client.rpc("claim_jobs", {
      p_limit: 1,
      p_lease_seconds: 60,
    });
    if (error) databaseError(error);
    return z.array(claimedJobSchema).max(1).parse(data)[0] ?? null;
  }
  async isEnabled(job: ClaimedJob): Promise<boolean> {
    const { data, error } = await this.client
      .from("module_configs")
      .select("enabled")
      .eq("user_id", job.user_id)
      .eq("module_id", job.module_id)
      .maybeSingle();
    if (error) databaseError(error);
    return data?.enabled === true;
  }
  async complete(job: ClaimedJob, completion: Completion): Promise<boolean> {
    const { data, error } = await this.client.rpc("complete_job", {
      p_job_id: job.id,
      p_lease_token: job.lease_token,
      p_outcome: completion.outcome,
      p_summary: completion.summary,
      p_error_code: completion.errorCode,
      p_data: completion.data ?? {},
      p_events: completion.events ?? [],
    });
    if (error) databaseError(error);
    return z.boolean().parse(data);
  }
}
