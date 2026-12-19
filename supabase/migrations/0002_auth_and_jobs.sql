begin;

-- Configuration writes now go through a validated owner-scoped RPC.
revoke insert, update, delete on public.module_configs from authenticated;
alter table public.jobs add column config_snapshot jsonb not null default '{}';
alter table public.jobs add column config_version integer not null default 1;
alter table public.jobs add column effect_key text;
alter table public.jobs add column parent_job_id uuid;
update public.jobs j set config_snapshot = c.config, config_version = c.config_version,
  effect_key = j.idempotency_key from public.module_configs c
  where c.user_id = j.user_id and c.module_id = j.module_id;
alter table public.jobs alter column effect_key set not null;
alter table public.jobs add constraint jobs_parent_fk foreign key (user_id,module_id,parent_job_id)
  references public.jobs(user_id,module_id,id);
create unique index jobs_one_retry on public.jobs(parent_job_id) where parent_job_id is not null;
alter table public.jobs drop constraint jobs_status_check;
alter table public.jobs add constraint jobs_status_check check (status in ('queued','running','succeeded','dead','cancelled','blocked'));
alter table public.executions drop constraint executions_status_check;
alter table public.executions add constraint executions_status_check
  check (status in ('running','succeeded','failed','timed_out','setup_required','cancelled'));

create table public.api_rate_limits (
  key text primary key,
  window_started_at timestamptz not null,
  hits integer not null check (hits > 0),
  expires_at timestamptz not null
);
create index rate_limits_expiry on public.api_rate_limits(expires_at);
alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from public, anon, authenticated;
grant all on public.api_rate_limits to service_role;

create function public.consume_api_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_hits integer; v_now timestamptz := clock_timestamp();
begin
  if length(p_key) not between 1 and 200 or p_limit not between 1 and 1000
    or p_window_seconds not between 1 and 86400 then raise exception 'invalid_rate_limit'; end if;
  insert into public.api_rate_limits as limits (key,window_started_at,hits,expires_at)
    values(p_key,v_now,1,v_now + make_interval(secs => p_window_seconds))
    on conflict (key) do update set
      hits = case when limits.expires_at <= v_now then 1 else least(limits.hits + 1, p_limit + 1) end,
      window_started_at = case when limits.expires_at <= v_now then v_now else limits.window_started_at end,
      expires_at = case when limits.expires_at <= v_now then v_now + make_interval(secs => p_window_seconds) else limits.expires_at end
    returning hits into v_hits;
  return v_hits <= p_limit;
end;
$$;

create function public.save_module_config(p_module_id text, p_config jsonb)
returns public.module_configs language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_row public.module_configs; v_minutes integer;
begin
  if v_user is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if jsonb_typeof(p_config) is distinct from 'object'
    or exists(select 1 from jsonb_object_keys(p_config) k where k not in ('enabled','schedule','notifications'))
    or jsonb_typeof(p_config->'enabled') is distinct from 'boolean'
    or jsonb_typeof(p_config->'notifications') is distinct from 'object'
    or jsonb_typeof(p_config->'notifications'->'telegram') is distinct from 'boolean'
    or jsonb_typeof(p_config->'notifications'->'email') is distinct from 'boolean'
    or exists(select 1 from jsonb_object_keys(p_config->'notifications') k where k not in ('telegram','email'))
    then raise exception 'invalid_config' using errcode = '22023'; end if;
  if p_config ? 'schedule' then
    if jsonb_typeof(p_config->'schedule') is distinct from 'object'
      or jsonb_typeof(p_config->'schedule'->'intervalMinutes') is distinct from 'number'
      or jsonb_typeof(p_config->'schedule'->'timeZone') is distinct from 'string'
      or exists(select 1 from jsonb_object_keys(p_config->'schedule') k where k not in ('intervalMinutes','timeZone'))
      then raise exception 'invalid_schedule' using errcode = '22023'; end if;
    if (p_config->'schedule'->>'intervalMinutes')::numeric not between 5 and 525600
      or trunc((p_config->'schedule'->>'intervalMinutes')::numeric) <> (p_config->'schedule'->>'intervalMinutes')::numeric
      or not exists(select 1 from pg_catalog.pg_timezone_names where name = p_config->'schedule'->>'timeZone')
      then raise exception 'invalid_schedule' using errcode = '22023'; end if;
    v_minutes := (p_config->'schedule'->>'intervalMinutes')::integer;
  end if;
  if not public.consume_api_rate_limit('config:' || v_user::text, 30, 60) then
    raise exception 'rate_limited' using errcode = 'P0001'; end if;
  insert into public.module_configs as c (user_id,module_id,enabled,config,next_run_at)
    values (v_user,p_module_id,(p_config->>'enabled')::boolean,p_config,
      case when (p_config->>'enabled')::boolean and v_minutes is not null then clock_timestamp() end)
    on conflict (user_id,module_id) do update set
      enabled = excluded.enabled, config = excluded.config, config_version = c.config_version + 1,
      next_run_at = case when not excluded.enabled or v_minutes is null then null
        when not c.enabled or c.config->'schedule' is distinct from excluded.config->'schedule'
          then clock_timestamp() else c.next_run_at end
    returning * into v_row;
  if not v_row.enabled then
    update public.jobs set status = 'cancelled', last_error_code = 'module_disabled'
      where user_id = v_user and module_id = p_module_id and status = 'queued';
  end if;
  insert into public.audit_events(user_id,action,subject_id) values(v_user,'module.config_saved',p_module_id);
  return v_row;
end;
$$;

create function public.enqueue_module_job(p_module_id text, p_idempotency_key text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_config public.module_configs; v_id uuid;
begin
  if v_user is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) not between 1 and 128 then
    raise exception 'invalid_idempotency_key' using errcode = '22023'; end if;
  if not public.consume_api_rate_limit('enqueue:' || v_user::text, 30, 60) then raise exception 'rate_limited'; end if;
  select * into v_config from public.module_configs
    where user_id = v_user and module_id = p_module_id for update;
  if not found or not v_config.enabled then raise exception 'module_disabled'; end if;
  insert into public.jobs(user_id,module_id,idempotency_key,effect_key,config_snapshot,config_version)
    values(v_user,p_module_id,'manual:' || p_module_id || ':' || p_idempotency_key,
      'manual:' || p_module_id || ':' || p_idempotency_key,v_config.config,v_config.config_version)
    on conflict (user_id,idempotency_key) do nothing returning id into v_id;
  if v_id is null then
    select id into v_id from public.jobs where user_id = v_user
      and idempotency_key = 'manual:' || p_module_id || ':' || p_idempotency_key;
  else
    insert into public.audit_events(user_id,action,subject_id) values(v_user,'job.enqueued',v_id::text);
  end if;
  return v_id;
end;
$$;

create function public.enqueue_due_jobs(p_limit integer default 50)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_config public.module_configs; v_count integer := 0; v_now timestamptz := clock_timestamp(); v_key text;
begin
  if p_limit is null or p_limit not between 1 and 100 then raise exception 'invalid_limit'; end if;
  for v_config in select * from public.module_configs where enabled and next_run_at <= v_now
    order by next_run_at,user_id,module_id limit p_limit for update skip locked
  loop
    v_key := 'schedule:' || v_config.module_id || ':' || extract(epoch from v_config.next_run_at)::text;
    insert into public.jobs(user_id,module_id,idempotency_key,effect_key,config_snapshot,config_version)
      values(v_config.user_id,v_config.module_id,v_key,v_key,v_config.config,v_config.config_version)
      on conflict (user_id,idempotency_key) do nothing;
    -- Coalesce missed intervals; never flood the queue after an outage.
    update public.module_configs set next_run_at = v_now + make_interval(mins => (config->'schedule'->>'intervalMinutes')::integer)
      where user_id = v_config.user_id and module_id = v_config.module_id;
    v_count := v_count + 1;
  end loop;
  delete from public.api_rate_limits where key in
    (select key from public.api_rate_limits where expires_at < v_now - interval '1 day' limit 100);
  return v_count;
end;
$$;

create function public.claim_jobs(p_limit integer default 1, p_lease_seconds integer default 60)
returns setof public.jobs language plpgsql security definer set search_path = '' as $$
declare v_job public.jobs; v_now timestamptz := clock_timestamp();
begin
  if p_limit is null or p_limit not between 1 and 10 or p_lease_seconds is null
    or p_lease_seconds not between 30 and 120 then raise exception 'invalid_claim'; end if;
  for v_job in select * from public.jobs where status = 'queued' and available_at <= v_now and attempts < max_attempts
    order by priority desc,available_at,id limit p_limit for update skip locked
  loop
    update public.jobs set status = 'running', attempts = attempts + 1, lease_token = gen_random_uuid(),
      lease_expires_at = v_now + make_interval(secs => p_lease_seconds) where id = v_job.id returning * into v_job;
    insert into public.executions(user_id,module_id,job_id,attempt,status)
      values(v_job.user_id,v_job.module_id,v_job.id,v_job.attempts,'running');
    return next v_job;
  end loop;
end;
$$;

create function public.job_retry_delay(p_attempt integer)
returns interval language sql volatile set search_path = '' as $$
  select make_interval(secs => least(3600.0, power(2.0, least(greatest(p_attempt - 1,0),12))) * (0.5 + random() * 0.5));
$$;

create function public.finish_job(p_job_id uuid, p_lease_token uuid, p_outcome text,
  p_summary text default null, p_error_code text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_job public.jobs; v_now timestamptz := clock_timestamp();
begin
  if p_outcome is null or p_outcome not in ('succeeded','failed','timed_out','setup_required','cancelled')
    or length(p_summary) > 2000 or length(p_error_code) > 64 then raise exception 'invalid_outcome'; end if;
  select * into v_job from public.jobs where id = p_job_id and status = 'running'
    and lease_token = p_lease_token and lease_expires_at > v_now for update;
  if not found or v_job.lease_expires_at <= clock_timestamp() then return false; end if;
  v_now := clock_timestamp();
  update public.executions set status = p_outcome, finished_at = v_now, summary = p_summary, error_code = p_error_code
    where job_id = v_job.id and attempt = v_job.attempts and status = 'running';
  update public.jobs set
    status = case when p_outcome = 'succeeded' then 'succeeded'
      when p_outcome = 'setup_required' then 'blocked' when p_outcome = 'cancelled' then 'cancelled'
      when attempts >= max_attempts then 'dead' else 'queued' end,
    available_at = case when p_outcome in ('failed','timed_out')
      then v_now + public.job_retry_delay(attempts) else available_at end,
    lease_token = null, lease_expires_at = null, last_error_code = p_error_code where id = v_job.id;
  return true;
end;
$$;

create function public.reap_expired_jobs(p_limit integer default 50)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_job public.jobs; v_now timestamptz := clock_timestamp(); v_count integer := 0;
begin
  if p_limit is null or p_limit not between 1 and 100 then raise exception 'invalid_limit'; end if;
  for v_job in select * from public.jobs where status = 'running' and lease_expires_at <= v_now
    order by lease_expires_at limit p_limit for update skip locked
  loop
    update public.executions set status = 'timed_out', finished_at = v_now, error_code = 'lease_expired'
      where job_id = v_job.id and attempt = v_job.attempts and status = 'running';
    update public.jobs set status = case when attempts >= max_attempts then 'dead' else 'queued' end,
      available_at = v_now + public.job_retry_delay(attempts), lease_token = null, lease_expires_at = null,
      last_error_code = 'lease_expired' where id = v_job.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create function public.retry_module_job(p_job_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_job public.jobs; v_config public.module_configs; v_id uuid;
begin
  if v_user is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if not public.consume_api_rate_limit('retry:' || v_user::text,30,60) then raise exception 'rate_limited'; end if;
  -- Always lock configuration before job, matching enqueue/disable lock order.
  select c.* into v_config from public.module_configs c join public.jobs j
    on j.user_id = c.user_id and j.module_id = c.module_id
    where j.id = p_job_id and j.user_id = v_user for update of c;
  if not found then raise exception 'job_not_found'; end if;
  if not v_config.enabled then raise exception 'module_disabled'; end if;
  select * into v_job from public.jobs where id = p_job_id and user_id = v_user for update;
  if v_job.status not in ('dead','blocked','cancelled') then raise exception 'job_not_retryable'; end if;
  insert into public.jobs(user_id,module_id,idempotency_key,effect_key,config_snapshot,config_version,parent_job_id,priority)
    values(v_user,v_job.module_id,'retry:' || v_job.id::text,v_job.effect_key,v_config.config,
      v_config.config_version,v_job.id,v_job.priority)
    on conflict (parent_job_id) where parent_job_id is not null do nothing returning id into v_id;
  if v_id is null then select id into v_id from public.jobs where parent_job_id = p_job_id and user_id = v_user;
  else insert into public.audit_events(user_id,action,subject_id) values(v_user,'job.retried',v_id::text); end if;
  return v_id;
end;
$$;

-- Definer functions have no PUBLIC/anon access; worker RPCs are service-role only.
revoke all on function public.consume_api_rate_limit(text,integer,integer) from public,anon,authenticated;
revoke all on function public.save_module_config(text,jsonb) from public,anon,authenticated;
revoke all on function public.enqueue_module_job(text,text) from public,anon,authenticated;
revoke all on function public.enqueue_due_jobs(integer) from public,anon,authenticated;
revoke all on function public.claim_jobs(integer,integer) from public,anon,authenticated;
revoke all on function public.job_retry_delay(integer) from public,anon,authenticated;
revoke all on function public.finish_job(uuid,uuid,text,text,text) from public,anon,authenticated;
revoke all on function public.reap_expired_jobs(integer) from public,anon,authenticated;
revoke all on function public.retry_module_job(uuid) from public,anon,authenticated;
grant execute on function public.save_module_config(text,jsonb), public.enqueue_module_job(text,text), public.retry_module_job(uuid) to authenticated;
grant execute on function public.consume_api_rate_limit(text,integer,integer), public.enqueue_due_jobs(integer),
  public.claim_jobs(integer,integer), public.finish_job(uuid,uuid,text,text,text), public.reap_expired_jobs(integer) to service_role;
commit;
