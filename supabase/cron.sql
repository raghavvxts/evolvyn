-- OPTIONAL CLOUD ACTIVATION ONLY: apply after migrations and verified deployment.
-- Enable Cron (pg_cron), pg_net and Vault in Supabase first.
-- Create Vault secrets via dashboard (never commit the values):
-- lifeos_dispatch_url = https://YOUR-VERIFIED-HOST/api/internal/dispatch
-- lifeos_cron_secret = same value as Vercel CRON_SECRET
-- Run once; use cron.alter_job to change an existing schedule.
select cron.schedule('lifeos-dispatch', '* * * * *', $schedule$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'lifeos_dispatch_url'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lifeos_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$schedule$);
-- Inspect cron.job_run_details AND net._http_response: scheduling an HTTP call
-- does not prove the remote dispatcher succeeded. Alert on stale executions.
-- Pause: select cron.unschedule('lifeos-dispatch');
