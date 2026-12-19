-- Foundation only. No cloud scheduler or worker functions are activated.
begin;
create table public.module_catalog (
  id text primary key,
  created_at timestamptz not null default now()
);
insert into public.module_catalog(id) values
('briefing'),
('project-sentinel'),
('opportunity-radar'),
('ai-intelligence'),
('finance-ipo'),
('release-radar'),
('price-watcher'),
('paper-scout'),
('uptime-guardian'),
('subscription-guardian'),
('domain-deployment');
alter table public.module_catalog enable row level security;
create policy catalog_read on public.module_catalog for select to authenticated using (true);
grant select on public.module_catalog to authenticated;

create table public.module_configs (
  user_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null references public.module_catalog(id),
  enabled boolean not null default false,
  config_version integer not null default 1 check (config_version > 0),
  config jsonb not null default '{}' check (jsonb_typeof(config) = 'object'),
  next_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id,module_id)
);
create index configs_due on public.module_configs(next_run_at) where enabled;

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  module_id text not null,
  idempotency_key text not null check (length(idempotency_key) between 1 and 256),
  status text not null default 'queued' check (status in ('queued','running','succeeded','dead','cancelled')),
  priority smallint not null default 0 check (priority between 0 and 100),
  available_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 20),
  lease_token uuid,
  lease_expires_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id,id),
  unique (user_id,module_id,id),
  unique (user_id,idempotency_key),
  foreign key (user_id,module_id) references public.module_configs(user_id,module_id) on delete cascade,
  check ((status = 'running' and lease_token is not null and lease_expires_at is not null)
    or (status <> 'running' and lease_token is null and lease_expires_at is null))
);
create index jobs_claim on public.jobs(priority desc,available_at,id) where status = 'queued';
create index jobs_reap on public.jobs(lease_expires_at) where status = 'running';
create index jobs_history on public.jobs(user_id,created_at desc,id desc);
create index jobs_module_fk on public.jobs(user_id,module_id);

create table public.executions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  module_id text not null,
  job_id uuid not null,
  attempt integer not null check (attempt > 0),
  status text not null check (status in ('running','succeeded','failed','timed_out','setup_required')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  error_code text,
  summary text,
  unique (job_id,attempt),
  foreign key (user_id,module_id,job_id) references public.jobs(user_id,module_id,id) on delete cascade,
  foreign key (user_id,module_id) references public.module_configs(user_id,module_id) on delete cascade,
  check (finished_at is null or finished_at >= started_at)
);
create index executions_history on public.executions(user_id,module_id,started_at desc,id desc);
create index executions_job_fk on public.executions(user_id,job_id);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  module_id text not null,
  source text not null,
  external_id text not null,
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id,id),
  unique (user_id,module_id,source,external_id),
  foreign key (user_id,module_id) references public.module_configs(user_id,module_id) on delete cascade
);

create table public.notification_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  module_id text not null,
  dedupe_key text not null,
  severity text not null check (severity in ('informational','low','medium','high','critical')),
  title text not null check (length(title) between 1 and 200),
  body text not null check (length(body) between 1 and 10000),
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id,id),
  unique (user_id,dedupe_key),
  foreign key (user_id,module_id) references public.module_configs(user_id,module_id) on delete cascade
);
create index events_history on public.notification_events(user_id,created_at desc,id desc);
create index events_module_fk on public.notification_events(user_id,module_id);

create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  event_id uuid not null,
  channel text not null check (channel in ('telegram','email')),
  status text not null default 'pending' check (status in ('pending','sending','accepted','delivered','failed','blocked','suppressed')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  provider_message_id text,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id,channel),
  foreign key (user_id,event_id) references public.notification_events(user_id,id) on delete cascade
);
create index deliveries_due on public.notification_deliveries(next_attempt_at,id) where status = 'pending';
create index deliveries_owner_event on public.notification_deliveries(user_id,event_id);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  subject_id text,
  created_at timestamptz not null default now()
);
create index audit_history on public.audit_events(user_id,created_at desc,id desc);

alter table public.module_configs enable row level security;
revoke all on public.module_configs from anon, authenticated;
grant select on public.module_configs to authenticated;
grant all on public.module_configs to service_role;
create policy owner_read on public.module_configs for select to authenticated using ((select auth.uid()) = user_id);
grant insert, update, delete on public.module_configs to authenticated;
create policy owner_insert on public.module_configs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy owner_update on public.module_configs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_delete on public.module_configs for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.jobs enable row level security;
revoke all on public.jobs from anon, authenticated;
grant select on public.jobs to authenticated;
grant all on public.jobs to service_role;
create policy owner_read on public.jobs for select to authenticated using ((select auth.uid()) = user_id);

alter table public.executions enable row level security;
revoke all on public.executions from anon, authenticated;
grant select on public.executions to authenticated;
grant all on public.executions to service_role;
create policy owner_read on public.executions for select to authenticated using ((select auth.uid()) = user_id);

alter table public.resources enable row level security;
revoke all on public.resources from anon, authenticated;
grant select on public.resources to authenticated;
grant all on public.resources to service_role;
create policy owner_read on public.resources for select to authenticated using ((select auth.uid()) = user_id);
grant insert, update, delete on public.resources to authenticated;
create policy owner_insert on public.resources for insert to authenticated with check ((select auth.uid()) = user_id);
create policy owner_update on public.resources for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_delete on public.resources for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.notification_events enable row level security;
revoke all on public.notification_events from anon, authenticated;
grant select on public.notification_events to authenticated;
grant all on public.notification_events to service_role;
create policy owner_read on public.notification_events for select to authenticated using ((select auth.uid()) = user_id);

alter table public.notification_deliveries enable row level security;
revoke all on public.notification_deliveries from anon, authenticated;
grant select on public.notification_deliveries to authenticated;
grant all on public.notification_deliveries to service_role;
create policy owner_read on public.notification_deliveries for select to authenticated using ((select auth.uid()) = user_id);

alter table public.audit_events enable row level security;
revoke all on public.audit_events from anon, authenticated;
grant select on public.audit_events to authenticated;
grant all on public.audit_events to service_role;
create policy owner_read on public.audit_events for select to authenticated using ((select auth.uid()) = user_id);

create function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function public.set_updated_at() from public;
create trigger update_timestamp before update on public.module_configs for each row execute function public.set_updated_at();
create trigger update_timestamp before update on public.jobs for each row execute function public.set_updated_at();
create trigger update_timestamp before update on public.resources for each row execute function public.set_updated_at();
create trigger update_timestamp before update on public.notification_deliveries for each row execute function public.set_updated_at();
commit;
