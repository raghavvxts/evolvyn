import {
  SupabaseDomainEventStore,
  SupabaseNotificationOutboxStore,
} from "../../../../server/outbox-store";
import {
  processNextDomainEvent,
  processNextNotification,
} from "../../../../notifications/worker";
import { dispatchStages } from "../../../../jobs/dispatch";
import { createAdminClient } from "../../../../server/supabase";
import { getEnvironment } from "../../../../server/env";
import {
  databaseError,
  endpoint,
  json,
  requireCronSecret,
} from "../../../../server/http";
import { SupabaseJobStore } from "../../../../server/job-store";
import { createBriefingHandler } from "../../../../modules/briefing/handler";
import { createModuleExecutor } from "../../../../jobs/worker";
import { processNextJob } from "../../../../jobs/worker";
export const runtime = "nodejs";
export const maxDuration = 60;
export const POST = endpoint(async (request) => {
  requireCronSecret(request, getEnvironment().CRON_SECRET);
  const deadline = Date.now() + 45000;
  const admin = createAdminClient();
  const { data: prepared, error } = await admin.rpc("prepare_dispatch", {
    p_limit: 25,
  });
  if (error) databaseError(error);
  const jobs = new SupabaseJobStore(admin);
  const events = new SupabaseDomainEventStore(admin);
  const deliveries = new SupabaseNotificationOutboxStore(admin);
  const stages = await dispatchStages(
    [
      {
        name: "jobs",
        budgetMs: 23000,
        run: () =>
          processNextJob(
            jobs,
            createModuleExecutor(
              new Map([["briefing", createBriefingHandler(admin)]]),
            ),
          ),
      },
      {
        name: "events",
        budgetMs: 15000,
        run: () => processNextDomainEvent(events),
      },
      {
        name: "deliveries",
        budgetMs: 20000,
        run: () => processNextNotification(deliveries),
      },
    ],
    deadline,
  );
  return json({ prepared, stages });
});
