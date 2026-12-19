import { createAdminClient } from "../../../../server/supabase";
import { getEnvironment } from "../../../../server/env";
import {
  databaseError,
  endpoint,
  json,
  requireCronSecret,
} from "../../../../server/http";
import { SupabaseJobStore } from "../../../../server/job-store";
import { processNextJob } from "../../../../jobs/worker";
export const runtime = "nodejs";
export const maxDuration = 60;
export const POST = endpoint(async (request) => {
  requireCronSecret(request, getEnvironment().CRON_SECRET);
  const deadline = Date.now() + 45_000;
  const admin = createAdminClient();
  const reaped = await admin.rpc("reap_expired_jobs", { p_limit: 50 });
  if (reaped.error) databaseError(reaped.error);
  const scheduled = await admin.rpc("enqueue_due_jobs", { p_limit: 50 });
  if (scheduled.error) databaseError(scheduled.error);
  const store = new SupabaseJobStore(admin);
  let completed = 0;
  let lostLeases = 0;
  // Leave 23 seconds for claim + config read + handler + completion (5+5+8+5).
  for (let count = 0; count < 3 && Date.now() < deadline - 23_000; count++) {
    const outcome = await processNextJob(store);
    if (outcome === "idle") break;
    if (outcome === "completed") completed++;
    else lostLeases++;
  }
  return json({
    reaped: reaped.data,
    scheduled: scheduled.data,
    completed,
    lostLeases,
  });
});
