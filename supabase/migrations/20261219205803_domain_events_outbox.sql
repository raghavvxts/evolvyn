begin;

create table public.module_results (
  id uuid primary key default gen_random_uuid(),user_id uuid not null,module_id text not null,
  source_job_id uuid not null,effect_key text not null,data jsonb not null,event_keys text[] not null,
  created_at timestamptz not null default now(),unique(user_id,id),unique(user_id,module_id,id),unique(user_id,module_id,effect_key),
  foreign key(user_id,module_id,source_job_id) references public.jobs(user_id,module_id,id) on delete cascade,
  check(jsonb_typeof(data)='object' and octet_length(data::text)<=8192),check(cardinality(event_keys)<=10)
);
create index module_results_history on public.module_results(user_id,created_at desc,id desc);
create index module_results_job on public.module_results(user_id,module_id,source_job_id);
create table public.domain_events (
  id uuid primary key default gen_random_uuid(),user_id uuid not null,result_id uuid not null,module_id text not null,
  event_key text not null,type text not null check(type='module.finding'),schema_version integer not null check(schema_version=1),
  correlation_key text not null check(correlation_key ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'),payload jsonb not null,
  created_at timestamptz not null default now(),unique(user_id,id),unique(user_id,result_id,event_key),
  foreign key(user_id,module_id,result_id) references public.module_results(user_id,module_id,id) on delete cascade,
  foreign key(user_id,module_id) references public.module_configs(user_id,module_id) on delete cascade,
  check(event_key ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'),check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=16384)
);
create index domain_events_history on public.domain_events(user_id,created_at desc,id desc);
create index domain_events_module on public.domain_events(user_id,module_id);
create table public.domain_event_consumptions (
  id uuid primary key default gen_random_uuid(),user_id uuid not null,event_id uuid not null,
  consumer_id text not null default 'notification-center' check(consumer_id='notification-center'),
  consumer_version integer not null default 1 check(consumer_version=1),
  status text not null default 'pending' check(status in ('pending','running','succeeded','suppressed','dead')),
  attempts integer not null default 0 check(attempts>=0),max_attempts integer not null default 5 check(max_attempts between 1 and 20),
  available_at timestamptz not null default now(),lease_token uuid,lease_expires_at timestamptz,last_error_code text,
  created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
  unique(user_id,id),unique(user_id,event_id,consumer_id,consumer_version),
  foreign key(user_id,event_id) references public.domain_events(user_id,id) on delete cascade,
  check((status='running' and lease_token is not null and lease_expires_at is not null) or
    (status<>'running' and lease_token is null and lease_expires_at is null))
);
create trigger update_timestamp before update on public.domain_event_consumptions for each row execute function public.set_updated_at();
create index consumption_due on public.domain_event_consumptions(available_at,id) where status='pending';
create index consumption_expiry on public.domain_event_consumptions(lease_expires_at) where status='running';
create table public.domain_event_attempts (
  id uuid primary key default gen_random_uuid(),user_id uuid not null,consumption_id uuid not null,
  attempt integer not null check(attempt>0),outcome text not null check(outcome in ('running','succeeded','suppressed','failed','timed_out')),
  started_at timestamptz not null default now(),finished_at timestamptz,error_code text,
  unique(consumption_id,attempt),foreign key(user_id,consumption_id) references public.domain_event_consumptions(user_id,id) on delete cascade
);
create index consumption_attempt_owner on public.domain_event_attempts(user_id,consumption_id);
create table public.notification_event_sources (
  user_id uuid not null,notification_id uuid not null,domain_event_id uuid not null,
  primary key(user_id,notification_id,domain_event_id),
  foreign key(user_id,notification_id) references public.notification_events(user_id,id) on delete cascade,
  foreign key(user_id,domain_event_id) references public.domain_events(user_id,id) on delete cascade
);
create index notification_sources_reverse on public.notification_event_sources(user_id,domain_event_id);

alter table public.notification_deliveries add column domain_event_id uuid;
alter table public.notification_deliveries add column idempotency_key text;
alter table public.notification_deliveries add column max_attempts integer not null default 5 check(max_attempts between 1 and 20);
alter table public.notification_deliveries add column lease_token uuid;
alter table public.notification_deliveries add column lease_expires_at timestamptz;
alter table public.notification_deliveries add constraint delivery_owner_id unique(user_id,id);
alter table public.notification_deliveries add constraint delivery_domain_owner foreign key(user_id,domain_event_id)
  references public.domain_events(user_id,id) on delete cascade;
create index delivery_domain_fk on public.notification_deliveries(user_id,domain_event_id) where domain_event_id is not null;
update public.notification_deliveries set idempotency_key='delivery:' || id::text;
alter table public.notification_deliveries alter column idempotency_key set not null;
alter table public.notification_deliveries add constraint delivery_effect_key unique(user_id,idempotency_key);
-- Do not blindly retry pre-lease sends whose external outcome is unknown.
update public.notification_deliveries set status='blocked',error_code='legacy_delivery_uncertain' where status='sending';
update public.notification_deliveries set status='failed' where status='pending' and attempts>=max_attempts;
alter table public.notification_deliveries add constraint delivery_lease_state check(
  (status='sending' and lease_token is not null and lease_expires_at is not null) or
  (status<>'sending' and lease_token is null and lease_expires_at is null));
create index delivery_expiry on public.notification_deliveries(lease_expires_at) where status='sending';
create table public.notification_delivery_attempts (
  id uuid primary key default gen_random_uuid(),user_id uuid not null,delivery_id uuid not null,
  attempt integer not null check(attempt>0),outcome text not null check(outcome in ('sending','accepted','delivered','failed','blocked','suppressed','timed_out')),
  started_at timestamptz not null default now(),finished_at timestamptz,error_code text,provider_message_id text,
  unique(delivery_id,attempt),foreign key(user_id,delivery_id) references public.notification_deliveries(user_id,id) on delete cascade
);
create index delivery_attempt_owner on public.notification_delivery_attempts(user_id,delivery_id);

-- Retain the original state-transition helper, but remove every API-role entrypoint to it.
alter function public.finish_job(uuid,uuid,text,text,text) set schema app_private;
alter function app_private.finish_job(uuid,uuid,text,text,text) rename to finish_job_state;
revoke all on function app_private.finish_job_state(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;

create or replace function app_private.finish_job_state(p_job_id uuid, p_lease_token uuid, p_outcome text,
  p_summary text default null, p_error_code text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_job public.jobs; v_now timestamptz := clock_timestamp(); v_applied integer;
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
    lease_token = null, lease_expires_at = null, last_error_code = p_error_code where id = v_job.id and status='running' and lease_token=p_lease_token and lease_expires_at>clock_timestamp();
  get diagnostics v_applied=row_count;
  return v_applied=1;
end;
$$;


create function app_private.complete_job(p_job_id uuid,p_lease_token uuid,p_outcome text,p_summary text,p_error_code text,p_data jsonb,p_events jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_job public.jobs;v_config public.module_configs;v_result public.module_results;v_event public.domain_events;
  v_input jsonb;v_payload jsonb;v_keys text[];v_count integer;v_outcome text:=p_outcome;
begin
  -- Match configuration-write lock order; disable cannot race an effectful commit.
  select c.* into v_config from public.module_configs c join public.jobs j on j.user_id=c.user_id and j.module_id=c.module_id
    where j.id=p_job_id for share of c;
  if not found then return false; end if;
  select * into v_job from public.jobs where id=p_job_id and status='running' and lease_token=p_lease_token for update;
  if not found or v_job.lease_expires_at<=clock_timestamp() then return false; end if;
  if p_outcome is null or p_outcome not in ('succeeded','failed','timed_out','setup_required','cancelled')
    or length(p_summary)>2000 or length(p_error_code)>64 then raise exception 'invalid_input' using errcode='22023'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>8192
    or jsonb_typeof(p_events) is distinct from 'array' or octet_length(p_events::text)>32768 then
    raise exception 'invalid_effects' using errcode='22023'; end if;
  if (select count(*) from jsonb_object_keys(p_data))>20 or exists(select 1 from jsonb_object_keys(p_data) k where length(k) not between 1 and 80)
    or jsonb_array_length(p_events)>10 then raise exception 'invalid_effects' using errcode='22023'; end if;
  if p_outcome<>'succeeded' and (p_data<>'{}'::jsonb or p_events<>'[]'::jsonb) then raise exception 'invalid_effects' using errcode='22023'; end if;
  if not v_config.enabled then v_outcome:='cancelled'; end if;
  begin
    if v_outcome='succeeded' then
      select coalesce(array_agg(value->>'key' order by value->>'key'),'{}'),count(*) into v_keys,v_count from jsonb_array_elements(p_events);
      if v_count<>(select count(distinct k) from unnest(v_keys) k) or array_position(v_keys,null) is not null then raise exception 'invalid_effects' using errcode='22023'; end if;
      insert into public.module_results(user_id,module_id,source_job_id,effect_key,data,event_keys)
        values(v_job.user_id,v_job.module_id,v_job.id,v_job.effect_key,p_data,v_keys)
        on conflict(user_id,module_id,effect_key) do nothing;
      select * into v_result from public.module_results where user_id=v_job.user_id and module_id=v_job.module_id and effect_key=v_job.effect_key;
      if v_result.data<>p_data or v_result.event_keys<>v_keys then raise exception 'effect_conflict'; end if;
      for v_input in select value from jsonb_array_elements(p_events) loop
        perform app_private.assert_payload(v_input,array['key','type','version','correlationKey','payload'],array['key','type','correlationKey']);
        v_payload:=v_input->'payload';
        perform app_private.assert_payload(v_payload,array['subject','details','severity','notify'],array['subject','details','severity']);
        if v_input->>'key' is null or (v_input->>'key') !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'
          or v_input->'type' is distinct from '"module.finding"'::jsonb or v_input->'version' is distinct from '1'::jsonb
          or v_input->>'correlationKey' is null or (v_input->>'correlationKey') !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'
          or jsonb_typeof(v_payload->'subject') is distinct from 'string' or length(v_payload->>'subject') not between 1 and 200
          or length(btrim(v_payload->>'subject'))=0 or jsonb_typeof(v_payload->'details') is distinct from 'string'
          or length(v_payload->>'details') not between 1 and 2000 or length(btrim(v_payload->>'details'))=0
          or jsonb_typeof(v_payload->'severity') is distinct from 'string' or v_payload->>'severity' not in ('informational','low','medium','high','critical')
          or jsonb_typeof(v_payload->'notify') is distinct from 'boolean' then raise exception 'invalid_event' using errcode='22023'; end if;
        insert into public.domain_events(user_id,result_id,module_id,event_key,type,schema_version,correlation_key,payload)
          values(v_job.user_id,v_result.id,v_job.module_id,v_input->>'key','module.finding',1,v_input->>'correlationKey',v_payload)
          on conflict(user_id,result_id,event_key) do nothing;
        select * into v_event from public.domain_events where user_id=v_job.user_id and result_id=v_result.id and event_key=v_input->>'key';
        if v_event.payload<>v_payload or v_event.correlation_key<>v_input->>'correlationKey' then raise exception 'effect_conflict'; end if;
        insert into public.domain_event_consumptions(user_id,event_id) values(v_job.user_id,v_event.id)
          on conflict(user_id,event_id,consumer_id,consumer_version) do nothing;
      end loop;
    end if;
    if not app_private.finish_job_state(p_job_id,p_lease_token,v_outcome,case when v_config.enabled then p_summary else 'Module disabled before completion' end,case when v_config.enabled then p_error_code else 'module_disabled' end) then
      raise exception 'lease_lost' using errcode='LF001'; end if;
    return true;
  exception when sqlstate 'LF001' then
    -- Roll back effects in this subtransaction when the lease expires during persistence.
    return false;
  end;
end;
$$;

create function app_private.claim_domain_consumptions(p_limit integer,p_lease_seconds integer)
returns setof public.domain_event_consumptions language plpgsql security definer set search_path='' as $$
declare v_row public.domain_event_consumptions;v_now timestamptz:=clock_timestamp();
begin
  if p_limit is null or p_limit not between 1 and 10 or p_lease_seconds is null or p_lease_seconds not between 30 and 120 then raise exception 'invalid_input' using errcode='22023'; end if;
  for v_row in select * from public.domain_event_consumptions where status='pending' and available_at<=v_now and attempts<max_attempts
    order by available_at,id limit p_limit for update skip locked loop
    update public.domain_event_consumptions set status='running',attempts=attempts+1,lease_token=gen_random_uuid(),
      lease_expires_at=clock_timestamp()+make_interval(secs=>p_lease_seconds),updated_at=clock_timestamp() where id=v_row.id returning * into v_row;
    insert into public.domain_event_attempts(user_id,consumption_id,attempt,outcome) values(v_row.user_id,v_row.id,v_row.attempts,'running');
    return next v_row;
  end loop;
end;
$$;
create function app_private.finish_domain_consumption(p_id uuid,p_token uuid,p_success boolean,p_error_code text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_row public.domain_event_consumptions;v_event public.domain_events;v_config public.module_configs;
  v_notification uuid;v_channel text;v_delivery uuid;v_outcome text;v_receipt_status text;v_applied integer;
begin
  if p_success is null or length(p_error_code)>64 then raise exception 'invalid_input' using errcode='22023'; end if;
  select e.* into v_event from public.domain_events e join public.domain_event_consumptions c on c.user_id=e.user_id and c.event_id=e.id where c.id=p_id;
  if not found then return false; end if;
  select * into v_config from public.module_configs where user_id=v_event.user_id and module_id=v_event.module_id for share;
  select * into v_row from public.domain_event_consumptions where id=p_id and status='running' and lease_token=p_token for update;
  if not found or v_row.lease_expires_at<=clock_timestamp() then return false; end if;
  begin
    if p_success and v_config.enabled then
      if (v_event.payload->>'notify')::boolean then
        insert into public.notification_events(user_id,module_id,dedupe_key,severity,title,body)
          values(v_event.user_id,v_event.module_id,'domain:'||v_event.correlation_key,v_event.payload->>'severity',v_event.payload->>'subject',v_event.payload->>'details')
          on conflict(user_id,dedupe_key) do nothing;
        select id into v_notification from public.notification_events where user_id=v_event.user_id and dedupe_key='domain:'||v_event.correlation_key;
        insert into public.notification_event_sources(user_id,notification_id,domain_event_id) values(v_event.user_id,v_notification,v_event.id) on conflict do nothing;
        foreach v_channel in array array['telegram','email'] loop
          if coalesce((v_config.config->'notifications'->>v_channel)::boolean,false) then
            v_delivery:=gen_random_uuid();
            insert into public.notification_deliveries(id,user_id,event_id,domain_event_id,channel,idempotency_key)
              values(v_delivery,v_event.user_id,v_notification,v_event.id,v_channel,'delivery:'||v_delivery::text)
              on conflict(event_id,channel) do nothing;
          end if;
        end loop;
      end if;
      v_outcome:='succeeded';v_receipt_status:='succeeded';
    elsif p_success then v_outcome:='suppressed';v_receipt_status:='suppressed';
    else v_outcome:='failed';v_receipt_status:=case when v_row.attempts>=v_row.max_attempts then 'dead' else 'pending' end;
    end if;
    update public.domain_event_consumptions set status=v_receipt_status,lease_token=null,lease_expires_at=null,last_error_code=p_error_code,
      available_at=case when not p_success then clock_timestamp()+public.job_retry_delay(attempts) else available_at end,updated_at=clock_timestamp()
      where id=p_id and status='running' and lease_token=p_token and lease_expires_at>clock_timestamp();
    get diagnostics v_applied=row_count;
    if v_applied=0 then raise exception 'lease_lost' using errcode='LF001'; end if;
    update public.domain_event_attempts set outcome=v_outcome,finished_at=clock_timestamp(),error_code=p_error_code where consumption_id=p_id and attempt=v_row.attempts;
    return true;
  exception when sqlstate 'LF001' then return false;
  end;
end;
$$;

create function app_private.claim_notification_deliveries(p_limit integer,p_lease_seconds integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_row public.notification_deliveries;v_notification public.notification_events;v_config public.module_configs;v_source public.domain_events;v_module text;v_results jsonb:='[]';v_now timestamptz:=clock_timestamp();
begin
  if p_limit is null or p_limit not between 1 and 10 or p_lease_seconds is null or p_lease_seconds not between 30 and 120 then raise exception 'invalid_input' using errcode='22023'; end if;
  for v_row in select * from public.notification_deliveries where status='pending' and next_attempt_at<=v_now and attempts<max_attempts
    order by next_attempt_at,id limit p_limit for update skip locked loop
    select * into v_notification from public.notification_events where user_id=v_row.user_id and id=v_row.event_id;
    select * into v_source from public.domain_events where user_id=v_row.user_id and id=v_row.domain_event_id;
    v_module:=coalesce(v_source.module_id,v_notification.module_id);
    select * into v_config from public.module_configs where user_id=v_row.user_id and module_id=v_module;
    update public.notification_deliveries set attempts=attempts+1 where id=v_row.id returning * into v_row;
    if not coalesce(v_config.enabled and (v_config.config->'notifications'->>v_row.channel)::boolean,false) then
      update public.notification_deliveries set status='suppressed',error_code='notification_disabled' where id=v_row.id;
      insert into public.notification_delivery_attempts(user_id,delivery_id,attempt,outcome,finished_at,error_code)
        values(v_row.user_id,v_row.id,v_row.attempts,'suppressed',clock_timestamp(),'notification_disabled');
    else
      update public.notification_deliveries set status='sending',lease_token=gen_random_uuid(),lease_expires_at=clock_timestamp()+make_interval(secs=>p_lease_seconds)
        where id=v_row.id returning * into v_row;
      insert into public.notification_delivery_attempts(user_id,delivery_id,attempt,outcome) values(v_row.user_id,v_row.id,v_row.attempts,'sending');
      v_results:=v_results||jsonb_build_array(to_jsonb(v_row)||jsonb_build_object('module_id',v_module,'title',coalesce(v_source.payload->>'subject',v_notification.title),'body',coalesce(v_source.payload->>'details',v_notification.body),'severity',coalesce(v_source.payload->>'severity',v_notification.severity)));
    end if;
  end loop;
  return v_results;
end;
$$;
create function app_private.finish_notification_delivery(p_id uuid,p_token uuid,p_outcome text,p_provider_id text,p_error_code text,p_retryable boolean,p_retry_after_seconds integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_row public.notification_deliveries;v_status text;v_applied integer;
begin
  if p_outcome is null or p_outcome not in ('accepted','delivered','failed','blocked','suppressed') or p_retryable is null
    or p_retry_after_seconds is null or p_retry_after_seconds not between 0 and 86400 or length(p_error_code)>64
    or length(p_provider_id)>512 or (p_outcome in ('accepted','delivered') and coalesce(length(btrim(p_provider_id)),0)=0)
    then raise exception 'invalid_input' using errcode='22023'; end if;
  select * into v_row from public.notification_deliveries where id=p_id and status='sending' and lease_token=p_token for update;
  if not found or v_row.lease_expires_at<=clock_timestamp() then return false; end if;
  v_status:=case when p_outcome='failed' and p_retryable and v_row.attempts<v_row.max_attempts then 'pending' else p_outcome end;
  update public.notification_deliveries set status=v_status,provider_message_id=p_provider_id,error_code=p_error_code,lease_token=null,lease_expires_at=null,
    next_attempt_at=case when v_status='pending' then clock_timestamp()+greatest(public.job_retry_delay(attempts),make_interval(secs=>p_retry_after_seconds)) else next_attempt_at end
    where id=p_id and status='sending' and lease_token=p_token and lease_expires_at>clock_timestamp();
  get diagnostics v_applied=row_count;
  if v_applied=0 then return false; end if;
  update public.notification_delivery_attempts set outcome=p_outcome,finished_at=clock_timestamp(),error_code=p_error_code,provider_message_id=p_provider_id
    where delivery_id=p_id and attempt=v_row.attempts;
  return true;
end;
$$;

create function app_private.reap_domain_consumptions(p_limit integer) returns integer language plpgsql security definer set search_path='' as $$
declare v_row public.domain_event_consumptions;v_count integer:=0;v_now timestamptz:=clock_timestamp();
begin
  if p_limit is null or p_limit not between 1 and 100 then raise exception 'invalid_input' using errcode='22023'; end if;
  for v_row in select * from public.domain_event_consumptions where status='running' and lease_expires_at<=v_now
    order by lease_expires_at limit p_limit for update skip locked loop
    update public.domain_event_attempts set outcome='timed_out',finished_at=clock_timestamp(),error_code='lease_expired' where consumption_id=v_row.id and attempt=v_row.attempts;
    update public.domain_event_consumptions set status=case when attempts>=max_attempts then 'dead' else 'pending' end,lease_token=null,lease_expires_at=null,
      available_at=clock_timestamp()+public.job_retry_delay(attempts),last_error_code='lease_expired' where id=v_row.id;
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$$;

create function app_private.reap_notification_deliveries(p_limit integer) returns integer language plpgsql security definer set search_path='' as $$
declare v_row public.notification_deliveries;v_count integer:=0;v_now timestamptz:=clock_timestamp();
begin
  if p_limit is null or p_limit not between 1 and 100 then raise exception 'invalid_input' using errcode='22023'; end if;
  for v_row in select * from public.notification_deliveries where status='sending' and lease_expires_at<=v_now
    order by lease_expires_at limit p_limit for update skip locked loop
    update public.notification_delivery_attempts set outcome='timed_out',finished_at=clock_timestamp(),error_code='lease_expired' where delivery_id=v_row.id and attempt=v_row.attempts;
    update public.notification_deliveries set status=case when attempts>=max_attempts then 'failed' else 'pending' end,lease_token=null,lease_expires_at=null,
      next_attempt_at=clock_timestamp()+public.job_retry_delay(attempts),error_code='lease_expired' where id=v_row.id;
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$$;

create function app_private.retry_domain_consumption(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_row public.domain_event_consumptions;
begin
  if v_user is null then raise exception 'unauthorized' using errcode='42501'; end if;
  if not public.consume_api_rate_limit('outbox-retry:'||v_user::text,30,60) then raise exception 'rate_limited'; end if;
  select * into v_row from public.domain_event_consumptions where id=p_id and user_id=v_user for update;
  if not found then raise exception 'outbox_not_found'; end if;
  if v_row.status not in ('dead') or v_row.attempts>=20 then raise exception 'outbox_not_retryable'; end if;
  update public.domain_event_consumptions set status='pending',max_attempts=least(20,attempts+5),
    available_at=clock_timestamp(),
    last_error_code=null where id=p_id;
  insert into public.audit_events(user_id,action,subject_id) values(v_user,'retry_domain_consumption',p_id::text);
  return true;
end;
$$;

create function app_private.retry_notification_delivery(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_row public.notification_deliveries;
begin
  if v_user is null then raise exception 'unauthorized' using errcode='42501'; end if;
  if not public.consume_api_rate_limit('outbox-retry:'||v_user::text,30,60) then raise exception 'rate_limited'; end if;
  select * into v_row from public.notification_deliveries where id=p_id and user_id=v_user for update;
  if not found then raise exception 'outbox_not_found'; end if;
  if v_row.status not in ('failed','blocked') or v_row.attempts>=20 then raise exception 'outbox_not_retryable'; end if;
  update public.notification_deliveries set status='pending',max_attempts=least(20,attempts+5),
    next_attempt_at=clock_timestamp(),
    error_code=null where id=p_id;
  insert into public.audit_events(user_id,action,subject_id) values(v_user,'retry_notification_delivery',p_id::text);
  return true;
end;
$$;

create function app_private.authorize_notification_delivery(p_id uuid,p_token uuid)
returns boolean language sql security definer set search_path='' as $$
  select exists(select 1 from public.notification_deliveries d join public.notification_events n on n.user_id=d.user_id and n.id=d.event_id
    left join public.domain_events e on e.user_id=d.user_id and e.id=d.domain_event_id
    join public.module_configs c on c.user_id=d.user_id and c.module_id=coalesce(e.module_id,n.module_id)
    where d.id=p_id and d.status='sending' and d.lease_token=p_token and d.lease_expires_at>clock_timestamp()
      and c.enabled and coalesce((c.config->'notifications'->>d.channel)::boolean,false));
$$;
create function app_private.prepare_dispatch(p_limit integer)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if p_limit is null or p_limit not between 1 and 50 then raise exception 'invalid_input' using errcode='22023'; end if;
  return jsonb_build_object('jobsReaped',public.reap_expired_jobs(p_limit),'consumptionsReaped',app_private.reap_domain_consumptions(p_limit),
    'deliveriesReaped',app_private.reap_notification_deliveries(p_limit),'scheduled',public.enqueue_due_jobs(p_limit));
end;
$$;

alter table public.module_results enable row level security;
create policy owner_read on public.module_results for select to authenticated using((select auth.uid())=user_id);
revoke all on public.module_results from public,anon,authenticated,service_role;
grant select on public.module_results to authenticated,service_role;

alter table public.domain_events enable row level security;
create policy owner_read on public.domain_events for select to authenticated using((select auth.uid())=user_id);
revoke all on public.domain_events from public,anon,authenticated,service_role;
grant select on public.domain_events to authenticated,service_role;

alter table public.domain_event_consumptions enable row level security;
create policy owner_read on public.domain_event_consumptions for select to authenticated using((select auth.uid())=user_id);
revoke all on public.domain_event_consumptions from public,anon,authenticated,service_role;
grant select on public.domain_event_consumptions to authenticated,service_role;

alter table public.domain_event_attempts enable row level security;
create policy owner_read on public.domain_event_attempts for select to authenticated using((select auth.uid())=user_id);
revoke all on public.domain_event_attempts from public,anon,authenticated,service_role;
grant select on public.domain_event_attempts to authenticated,service_role;

alter table public.notification_event_sources enable row level security;
create policy owner_read on public.notification_event_sources for select to authenticated using((select auth.uid())=user_id);
revoke all on public.notification_event_sources from public,anon,authenticated,service_role;
grant select on public.notification_event_sources to authenticated,service_role;

alter table public.notification_delivery_attempts enable row level security;
create policy owner_read on public.notification_delivery_attempts for select to authenticated using((select auth.uid())=user_id);
revoke all on public.notification_delivery_attempts from public,anon,authenticated,service_role;
grant select on public.notification_delivery_attempts to authenticated,service_role;
revoke all on public.notification_events from public,anon,authenticated,service_role;
grant select on public.notification_events to authenticated,service_role;
revoke all on public.notification_deliveries from public,anon,authenticated,service_role;
grant select on public.notification_deliveries to authenticated,service_role;

revoke all on function app_private.prepare_dispatch(integer) from public,anon,authenticated,service_role;
create function public.prepare_dispatch(p_limit integer default 25) returns jsonb language sql security invoker set search_path='' as $$
  select app_private.prepare_dispatch(p_limit); $$;
revoke all on function public.prepare_dispatch(integer) from public,anon,authenticated,service_role;
grant execute on function public.prepare_dispatch(integer) to service_role;
grant execute on function app_private.prepare_dispatch(integer) to service_role;

revoke all on function app_private.authorize_notification_delivery(uuid,uuid) from public,anon,authenticated,service_role;
create function public.authorize_notification_delivery(p_id uuid,p_token uuid) returns boolean language sql security invoker set search_path='' as $$
  select app_private.authorize_notification_delivery(p_id,p_token); $$;
revoke all on function public.authorize_notification_delivery(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.authorize_notification_delivery(uuid,uuid) to service_role;
grant execute on function app_private.authorize_notification_delivery(uuid,uuid) to service_role;

revoke all on function app_private.complete_job(uuid,uuid,text,text,text,jsonb,jsonb) from public,anon,authenticated,service_role;
create function public.complete_job(p_job_id uuid,p_lease_token uuid,p_outcome text,p_summary text default null,p_error_code text default null,p_data jsonb default '{}',p_events jsonb default '[]') returns boolean language sql security invoker set search_path='' as $$
  select app_private.complete_job(p_job_id,p_lease_token,p_outcome,p_summary,p_error_code,p_data,p_events); $$;
revoke all on function public.complete_job(uuid,uuid,text,text,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.complete_job(uuid,uuid,text,text,text,jsonb,jsonb) to service_role;
grant execute on function app_private.complete_job(uuid,uuid,text,text,text,jsonb,jsonb) to service_role;

revoke all on function app_private.claim_domain_consumptions(integer,integer) from public,anon,authenticated,service_role;
create function public.claim_domain_consumptions(p_limit integer default 1,p_lease_seconds integer default 60) returns setof public.domain_event_consumptions language sql security invoker set search_path='' as $$
  select * from app_private.claim_domain_consumptions(p_limit,p_lease_seconds); $$;
revoke all on function public.claim_domain_consumptions(integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.claim_domain_consumptions(integer,integer) to service_role;
grant execute on function app_private.claim_domain_consumptions(integer,integer) to service_role;

revoke all on function app_private.finish_domain_consumption(uuid,uuid,boolean,text) from public,anon,authenticated,service_role;
create function public.finish_domain_consumption(p_id uuid,p_token uuid,p_success boolean,p_error_code text default null) returns boolean language sql security invoker set search_path='' as $$
  select app_private.finish_domain_consumption(p_id,p_token,p_success,p_error_code); $$;
revoke all on function public.finish_domain_consumption(uuid,uuid,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.finish_domain_consumption(uuid,uuid,boolean,text) to service_role;
grant execute on function app_private.finish_domain_consumption(uuid,uuid,boolean,text) to service_role;

revoke all on function app_private.claim_notification_deliveries(integer,integer) from public,anon,authenticated,service_role;
create function public.claim_notification_deliveries(p_limit integer default 1,p_lease_seconds integer default 60) returns jsonb language sql security invoker set search_path='' as $$
  select app_private.claim_notification_deliveries(p_limit,p_lease_seconds); $$;
revoke all on function public.claim_notification_deliveries(integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.claim_notification_deliveries(integer,integer) to service_role;
grant execute on function app_private.claim_notification_deliveries(integer,integer) to service_role;

revoke all on function app_private.finish_notification_delivery(uuid,uuid,text,text,text,boolean,integer) from public,anon,authenticated,service_role;
create function public.finish_notification_delivery(p_id uuid,p_token uuid,p_outcome text,p_provider_id text default null,p_error_code text default null,p_retryable boolean default false,p_retry_after_seconds integer default 0) returns boolean language sql security invoker set search_path='' as $$
  select app_private.finish_notification_delivery(p_id,p_token,p_outcome,p_provider_id,p_error_code,p_retryable,p_retry_after_seconds); $$;
revoke all on function public.finish_notification_delivery(uuid,uuid,text,text,text,boolean,integer) from public,anon,authenticated,service_role;
grant execute on function public.finish_notification_delivery(uuid,uuid,text,text,text,boolean,integer) to service_role;
grant execute on function app_private.finish_notification_delivery(uuid,uuid,text,text,text,boolean,integer) to service_role;

revoke all on function app_private.reap_domain_consumptions(integer) from public,anon,authenticated,service_role;
create function public.reap_domain_consumptions(p_limit integer default 50) returns integer language sql security invoker set search_path='' as $$
  select app_private.reap_domain_consumptions(p_limit); $$;
revoke all on function public.reap_domain_consumptions(integer) from public,anon,authenticated,service_role;
grant execute on function public.reap_domain_consumptions(integer) to service_role;
grant execute on function app_private.reap_domain_consumptions(integer) to service_role;

revoke all on function app_private.reap_notification_deliveries(integer) from public,anon,authenticated,service_role;
create function public.reap_notification_deliveries(p_limit integer default 50) returns integer language sql security invoker set search_path='' as $$
  select app_private.reap_notification_deliveries(p_limit); $$;
revoke all on function public.reap_notification_deliveries(integer) from public,anon,authenticated,service_role;
grant execute on function public.reap_notification_deliveries(integer) to service_role;
grant execute on function app_private.reap_notification_deliveries(integer) to service_role;

revoke all on function app_private.retry_domain_consumption(uuid) from public,anon,authenticated,service_role;
create function public.retry_domain_consumption(p_id uuid) returns boolean language sql security invoker set search_path='' as $$
  select app_private.retry_domain_consumption(p_id); $$;
revoke all on function public.retry_domain_consumption(uuid) from public,anon,authenticated,service_role;
grant execute on function public.retry_domain_consumption(uuid) to authenticated;
grant execute on function app_private.retry_domain_consumption(uuid) to authenticated;

revoke all on function app_private.retry_notification_delivery(uuid) from public,anon,authenticated,service_role;
create function public.retry_notification_delivery(p_id uuid) returns boolean language sql security invoker set search_path='' as $$
  select app_private.retry_notification_delivery(p_id); $$;
revoke all on function public.retry_notification_delivery(uuid) from public,anon,authenticated,service_role;
grant execute on function public.retry_notification_delivery(uuid) to authenticated;
grant execute on function app_private.retry_notification_delivery(uuid) to authenticated;

grant usage on schema app_private to service_role;
-- Compatibility entrypoint: old callers also get atomic completion, with empty effects.
create function public.finish_job(p_job_id uuid,p_lease_token uuid,p_outcome text,p_summary text default null,p_error_code text default null)
returns boolean language sql security invoker set search_path='' as $$
  select app_private.complete_job(p_job_id,p_lease_token,p_outcome,p_summary,p_error_code,'{}'::jsonb,'[]'::jsonb); $$;
revoke all on function public.finish_job(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finish_job(uuid,uuid,text,text,text) to service_role;
commit;
