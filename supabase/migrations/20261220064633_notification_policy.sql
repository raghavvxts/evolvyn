begin;
create table public.notification_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 version bigint not null default 1 check(version>0), settings jsonb not null,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create trigger update_timestamp before update on public.notification_preferences for each row execute function public.set_updated_at();
create table public.notification_destinations (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 channel text not null check(channel in ('email','telegram')),version bigint not null default 1 check(version>0),
 address text,verified_at timestamptz,verification_source text check(verification_source in ('supabase_auth','telegram_webhook')),
 updated_at timestamptz not null default now(),unique(user_id,channel),unique(user_id,id),
 check((address is null and verified_at is null and verification_source is null) or
 (length(address) between 1 and 320 and verified_at is not null and verification_source is not null))
);
create unique index destination_verified_address on public.notification_destinations(channel,address) where address is not null;
create table app_private.telegram_link_tokens (
 user_id uuid primary key references auth.users(id) on delete cascade,token_hash text not null unique check(token_hash~'^[0-9a-f]{64}$'),
 destination_version bigint not null,expires_at timestamptz not null
);
create table app_private.telegram_link_updates(update_id bigint primary key,created_at timestamptz not null default now());
create table public.notification_digests (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 channel text not null check(channel in ('email','telegram')),frequency text not null check(frequency in ('daily','weekly')),
 member_count integer not null default 1 check(member_count between 1 and 10),policy_version bigint not null,destination_id uuid not null,destination_version bigint not null,
 title text not null check(length(title)<=200),body text not null check(length(body)<=3500),severity text not null,
 created_at timestamptz not null default now(),unique(user_id,id),
 foreign key(user_id,destination_id) references public.notification_destinations(user_id,id)
);
create index digests_owner_history on public.notification_digests(user_id,created_at desc,id desc);
alter table public.notification_deliveries alter column event_id drop not null;
alter table public.notification_deliveries add column digest_id uuid;
alter table public.notification_deliveries add column destination_id uuid;
alter table public.notification_deliveries add column destination_version bigint;
alter table public.notification_deliveries add column send_attempts integer not null default 0 check(send_attempts>=0);
alter table public.notification_deliveries add column failure_attempts integer not null default 0 check(failure_attempts>=0);
update public.notification_deliveries set send_attempts=attempts,failure_attempts=attempts;
alter table public.notification_deliveries add constraint delivery_destination_owner foreign key(user_id,destination_id) references public.notification_destinations(user_id,id);
alter table public.notification_deliveries add constraint delivery_destination_binding check((destination_id is null)=(destination_version is null));
alter table public.notification_deliveries add constraint delivery_digest_owner foreign key(user_id,digest_id) references public.notification_digests(user_id,id) on delete cascade;
alter table public.notification_deliveries add constraint delivery_envelope check((event_id is not null)::integer+(digest_id is not null)::integer=1);
create unique index delivery_digest_unique on public.notification_deliveries(digest_id) where digest_id is not null;
create index delivery_destination_fk on public.notification_deliveries(user_id,destination_id) where destination_id is not null;
alter table public.notification_deliveries drop constraint notification_deliveries_status_check;
alter table public.notification_deliveries add constraint notification_deliveries_status_check check(status in ('pending','sending','accepted','delivered','failed','blocked','suppressed','batched'));
create table public.notification_digest_items (
 user_id uuid not null,digest_id uuid not null,delivery_id uuid not null,ordinal integer not null check(ordinal between 1 and 10),
 primary key(user_id,delivery_id),unique(digest_id,ordinal),
 foreign key(user_id,digest_id) references public.notification_digests(user_id,id) on delete cascade,
 foreign key(user_id,delivery_id) references public.notification_deliveries(user_id,id) on delete cascade
);
create index digest_items_batch on public.notification_digest_items(user_id,digest_id);
alter table public.notification_delivery_attempts add column provider_started_at timestamptz;
alter table public.notification_delivery_attempts drop constraint notification_delivery_attempts_outcome_check;
alter table public.notification_delivery_attempts add constraint notification_delivery_attempts_outcome_check check(outcome in ('sending','accepted','delivered','failed','blocked','suppressed','timed_out','deferred'));
create index delivery_attempt_history on public.notification_delivery_attempts(user_id,delivery_id,started_at desc,id desc);
create function app_private.notification_defaults() returns jsonb language sql immutable set search_path='' as $$
 select '{"paused":false,"timeZone":"UTC","minimumSeverity":"informational","quietHours":{"enabled":false,"start":"22:00","end":"07:00"},"criticalBypassQuiet":false,"channels":{"telegram":{"enabled":false,"frequency":"immediate","digestTime":"09:00","weeklyDay":1},"email":{"enabled":false,"frequency":"daily","digestTime":"09:00","weeklyDay":1}}}'::jsonb;
$$;
create function app_private.validate_notification_settings(p jsonb) returns void language plpgsql set search_path='' as $$
declare c jsonb;q jsonb;k text;
begin
 perform app_private.assert_payload(p,array['paused','timeZone','minimumSeverity','quietHours','criticalBypassQuiet','channels'],array['timeZone','minimumSeverity']);
 if p is null or jsonb_typeof(p->'paused') is distinct from 'boolean' or jsonb_typeof(p->'criticalBypassQuiet') is distinct from 'boolean'
 or not exists(select 1 from pg_catalog.pg_timezone_names where name=p->>'timeZone')
 or p->>'minimumSeverity' is null or p->>'minimumSeverity' not in ('informational','low','medium','high','critical') then raise exception 'invalid_input' using errcode='22023'; end if;
 q:=p->'quietHours';perform app_private.assert_payload(q,array['enabled','start','end'],array['start','end']);
 if jsonb_typeof(q->'enabled') is distinct from 'boolean' or coalesce(q->>'start','')!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(q->>'end','')!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' or q->>'start'=q->>'end' then raise exception 'invalid_input' using errcode='22023'; end if;
 perform app_private.assert_payload(p->'channels',array['telegram','email'],array[]::text[]);
 foreach k in array array['telegram','email'] loop
 c:=p->'channels'->k;perform app_private.assert_payload(c,array['enabled','frequency','digestTime','weeklyDay'],array['frequency','digestTime']);
 if jsonb_typeof(c->'enabled') is distinct from 'boolean' or coalesce(c->>'frequency','') not in ('immediate','daily','weekly')
 or coalesce(c->>'digestTime','')!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' or jsonb_typeof(c->'weeklyDay') is distinct from 'number'
 or (c->>'weeklyDay')!~'^[1-7]$' then raise exception 'invalid_input' using errcode='22023'; end if;
 end loop;
end; $$;
-- Serialize routing and owner changes before row locks; hash collisions only serialize.
create function app_private.notification_lock(p_user uuid,p_channel text) returns void language sql set search_path='' as $$
 select pg_catalog.pg_advisory_xact_lock(726019,pg_catalog.hashtext(p_user::text||':'||p_channel)); $$;
create function app_private.update_notification_preferences(p_expected_version bigint,p_settings jsonb) returns public.notification_preferences
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();r public.notification_preferences;
begin
 if u is null then raise exception 'unauthorized' using errcode='42501';end if;
 perform app_private.validate_notification_settings(p_settings);
 if not public.consume_api_rate_limit('notification-preferences:'||u,30,60) then raise exception 'rate_limited';end if;
 perform app_private.notification_lock(u,'email');perform app_private.notification_lock(u,'telegram');
 select * into r from public.notification_preferences where user_id=u for update;
 if coalesce(r.version,0) is distinct from p_expected_version then raise exception 'version_conflict';end if;
 insert into public.notification_preferences(user_id,settings) values(u,p_settings) on conflict(user_id) do update set settings=excluded.settings,version=public.notification_preferences.version+1 returning * into r;
 insert into public.audit_events(user_id,action,subject_id) values(u,'notification_preferences_updated',r.version::text);return r;
end; $$;
create function app_private.set_notification_destination(p_channel text,p_expected_version bigint,p_action text,p_token_hash text default null)
returns public.notification_destinations language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();r public.notification_destinations;a text;confirmed timestamptz;
begin
 if u is null then raise exception 'unauthorized' using errcode='42501';end if;
 if p_channel is null or p_channel not in ('email','telegram') or p_action is null or p_action not in ('unlink','bind_email','link_telegram') or (p_action='bind_email' and p_channel<>'email') or (p_action='link_telegram' and (p_channel<>'telegram' or coalesce(p_token_hash,'')!~'^[0-9a-f]{64}$')) then raise exception 'invalid_input' using errcode='22023';end if;
 if not public.consume_api_rate_limit('notification-destination:'||u,10,3600) then raise exception 'rate_limited';end if;
 perform app_private.notification_lock(u,p_channel);
 select * into r from public.notification_destinations where user_id=u and channel=p_channel for update;
 if coalesce(r.version,0) is distinct from p_expected_version then raise exception 'version_conflict';end if;
 if p_action='bind_email' then
 select email,email_confirmed_at into a,confirmed from auth.users where id=u;
 if a is null or confirmed is null then raise exception 'email_not_verified';end if;
 end if;
 insert into public.notification_destinations(user_id,channel,address,verified_at,verification_source) values(u,p_channel,a,confirmed,case when a is not null then 'supabase_auth' end)
 on conflict(user_id,channel) do update set address=excluded.address,verified_at=excluded.verified_at,verification_source=excluded.verification_source,version=public.notification_destinations.version+1,updated_at=clock_timestamp() returning * into r;
 if p_channel='telegram' then
 delete from app_private.telegram_link_tokens where user_id=u;
 if p_action='link_telegram' then insert into app_private.telegram_link_tokens values(u,p_token_hash,r.version,clock_timestamp()+interval '10 minutes');end if;
 end if;
 insert into public.audit_events(user_id,action,subject_id) values(u,'notification_destination_'||p_action,r.id::text);return r;
end; $$;
create function app_private.consume_telegram_link(p_update_id bigint,p_token_hash text,p_chat_id text) returns boolean
language plpgsql security definer set search_path='' as $$
declare t app_private.telegram_link_tokens;r public.notification_destinations;
begin
 if p_update_id is null or p_update_id<0 or coalesce(p_token_hash,'')!~'^[0-9a-f]{64}$' or coalesce(p_chat_id,'')!~'^[1-9][0-9]{0,15}$' then raise exception 'invalid_input' using errcode='22023';end if;
 if not public.consume_api_rate_limit('telegram-link-webhook',100,60) then raise exception 'rate_limited';end if;
 insert into app_private.telegram_link_updates(update_id) values(p_update_id) on conflict do nothing;
 if not found then return false;end if;
 select * into t from app_private.telegram_link_tokens where token_hash=p_token_hash;
 if not found then return false;end if;
 perform app_private.notification_lock(t.user_id,'telegram');
 select * into t from app_private.telegram_link_tokens where token_hash=p_token_hash for update;
 if not found or t.expires_at<=clock_timestamp() then return false;end if;
 select * into r from public.notification_destinations where user_id=t.user_id and channel='telegram' for update;
 if r.version<>t.destination_version then return false;end if;
 begin
 update public.notification_destinations set address=p_chat_id,version=version+1,verified_at=clock_timestamp(),verification_source='telegram_webhook',updated_at=clock_timestamp() where id=r.id;
 exception when unique_violation then return false;end;
 delete from app_private.telegram_link_tokens where user_id=t.user_id;
 insert into public.audit_events(user_id,action,subject_id) values(t.user_id,'telegram_linked',r.id::text);return true;
end; $$;
create function app_private.quiet_end(p_at timestamptz,p_settings jsonb) returns timestamptz language plpgsql stable set search_path='' as $$
declare q jsonb:=p_settings->'quietHours';local_time time;s time:=(q->>'start')::time;e time:=(q->>'end')::time;t timestamptz;
begin
 if not (q->>'enabled')::boolean then return p_at;end if;
 for i in 0..2880 loop
 t:=case when i=0 then p_at else date_trunc('minute',p_at)+make_interval(mins=>i) end;
 local_time:=(t at time zone (p_settings->>'timeZone'))::time;
 if not(case when s<e then local_time>=s and local_time<e else local_time>=s or local_time<e end) then return t;end if;
 end loop;
 raise exception 'invalid_quiet_window' using errcode='22023';
end; $$;
create function app_private.digest_due(p_created timestamptz,p_settings jsonb,p_channel text) returns timestamptz language plpgsql stable set search_path='' as $$
declare c jsonb:=p_settings->'channels'->p_channel;l timestamp:=p_created at time zone (p_settings->>'timeZone');slot timestamp;days integer;
begin
 slot:=l::date+(c->>'digestTime')::time;
 if c->>'frequency'='weekly' then days:=((c->>'weeklyDay')::integer-extract(isodow from l)::integer+7)%7;slot:=slot+make_interval(days=>days);end if;
 if slot at time zone (p_settings->>'timeZone')<p_created then slot:=slot+case when c->>'frequency'='weekly' then interval '7 days' else interval '1 day' end;end if;
 return slot at time zone (p_settings->>'timeZone');
end; $$;
create function app_private.delivery_policy(p_id uuid,p_at timestamptz) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.notification_deliveries;s jsonb;v bigint;dest public.notification_destinations;mod text;sev text;enabled boolean;due timestamptz;mode text;batch public.notification_digests;member record;
begin
 select * into d from public.notification_deliveries where id=p_id;
 if not found then return jsonb_build_object('action','block','reason','outbox_not_found');end if;
 select settings,version into s,v from public.notification_preferences where user_id=d.user_id;
 s:=coalesce(s,app_private.notification_defaults());v:=coalesce(v,0);
 if not (s->'channels'->d.channel->>'enabled')::boolean then return jsonb_build_object('action','suppress','reason','channel_disabled');end if;
 if (s->>'paused')::boolean then return jsonb_build_object('action','defer','reason','notifications_paused','notBefore',p_at+interval '5 minutes');end if;
 select * into dest from public.notification_destinations where user_id=d.user_id and channel=d.channel;
 if dest.address is null or (d.destination_id is not null and (d.destination_id<>dest.id or d.destination_version<>dest.version)) then return jsonb_build_object('action','block','reason','destination_unavailable');end if;
 if d.channel='email' and not exists(select 1 from auth.users where id=d.user_id and email=dest.address and email_confirmed_at is not null) then return jsonb_build_object('action','block','reason','email_not_verified');end if;
 mode:=s->'channels'->d.channel->>'frequency';
 if d.digest_id is not null then
 select * into batch from public.notification_digests where id=d.digest_id;
 if (select count(*) from public.notification_digest_items where digest_id=d.digest_id)<>batch.member_count then return jsonb_build_object('action','block','reason','digest_member_missing');end if;
 due:=app_private.quiet_end(p_at,s);
 if due>p_at then return jsonb_build_object('action','defer','reason','quiet_hours','notBefore',due);end if;
 if batch.policy_version<>v or batch.destination_id<>dest.id or batch.destination_version<>dest.version then return jsonb_build_object('action','block','reason','digest_policy_changed');end if;
 for member in select delivery_id from public.notification_digest_items where digest_id=d.digest_id loop
 if app_private.delivery_policy(member.delivery_id,p_at)->>'action'<>'send' then return jsonb_build_object('action','block','reason','digest_member_policy_changed');end if;
 end loop;
 sev:=batch.severity;
 else
 select coalesce(e.module_id,n.module_id),coalesce(e.payload->>'severity',n.severity),c.enabled and coalesce((c.config->'notifications'->>d.channel)::boolean,false)
 into mod,sev,enabled from public.notification_events n left join public.domain_events e on e.user_id=n.user_id and e.id=d.domain_event_id
 join public.module_configs c on c.user_id=n.user_id and c.module_id=coalesce(e.module_id,n.module_id) where n.id=d.event_id and n.user_id=d.user_id;
 if not coalesce(enabled,false) then return jsonb_build_object('action','suppress','reason','notification_disabled');end if;
 if array_position(array['informational','low','medium','high','critical'],sev)<array_position(array['informational','low','medium','high','critical'],s->>'minimumSeverity') then return jsonb_build_object('action','suppress','reason','below_minimum_severity');end if;
 end if;
 due:=app_private.quiet_end(p_at,s);
 -- A digest never uses one urgent member to bypass quiet hours for its other members.
 if due>p_at and not(d.digest_id is null and sev='critical' and (s->>'criticalBypassQuiet')::boolean) then return jsonb_build_object('action','defer','reason','quiet_hours','notBefore',due);end if;
 if d.digest_id is null and d.status<>'batched' and mode<>'immediate' then
 due:=app_private.digest_due(d.created_at,s,d.channel);
 if due>p_at then return jsonb_build_object('action','defer','reason','digest_wait','notBefore',due);end if;
 end if;
 return jsonb_build_object('action','send','mode',mode,'policyVersion',v,'destination',jsonb_build_object('id',dest.id,'version',dest.version,'channel',dest.channel,'address',dest.address));
end; $$;
create or replace function app_private.claim_notification_deliveries(p_limit integer,p_lease_seconds integer)
returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare candidate record;d public.notification_deliveries;peer public.notification_deliveries;policy jsonb;pp jsonb;batch_id uuid;container uuid;
 result jsonb:='[]';n integer;body text;title text;severity text;source record;now_at timestamptz:=clock_timestamp();
begin
 if p_limit is null or p_limit not between 1 and 10 or p_lease_seconds is null or p_lease_seconds not between 30 and 120 then raise exception 'invalid_input' using errcode='22023';end if;
 -- Bounded scan, not an unlimited owner transaction. Advisory guard precedes all row locks.
 for candidate in select id,user_id,channel from public.notification_deliveries where status='pending' and next_attempt_at<=now_at and send_attempts<max_attempts and failure_attempts<max_attempts order by next_attempt_at,id limit 50 loop
 exit when jsonb_array_length(result)>=p_limit;
 if not pg_catalog.pg_try_advisory_xact_lock(726019,pg_catalog.hashtext(candidate.user_id::text||':'||candidate.channel)) then continue;end if;
 select * into d from public.notification_deliveries where id=candidate.id and status='pending' and next_attempt_at<=now_at for update skip locked;
 if not found then continue;end if;
 policy:=app_private.delivery_policy(d.id,clock_timestamp());
 if policy->>'action'='defer' then update public.notification_deliveries set next_attempt_at=(policy->>'notBefore')::timestamptz,error_code=policy->>'reason' where id=d.id;continue;end if;
 if policy->>'action'<>'send' then update public.notification_deliveries set status=case when policy->>'action'='block' then 'blocked' else 'suppressed' end,error_code=policy->>'reason' where id=d.id;continue;end if;
 if d.digest_id is null and policy->>'mode'<>'immediate' then
 batch_id:=gen_random_uuid();container:=gen_random_uuid();n:=0;body:='';severity:='informational';
 -- Freeze a small source-authorized batch at dispatch; no mutable payload under a stable key.
 for peer in select * from public.notification_deliveries where user_id=d.user_id and channel=d.channel and status='pending' and event_id is not null and next_attempt_at<=now_at and send_attempts<max_attempts and failure_attempts<max_attempts order by created_at,id limit 10 for update skip locked loop
 pp:=app_private.delivery_policy(peer.id,clock_timestamp());
 if pp->>'action'<>'send' or pp->>'mode'<>policy->>'mode' then continue;end if;
 select coalesce(e.payload->>'subject',a.title) as title,coalesce(e.payload->>'details',a.body) as body,coalesce(e.payload->>'severity',a.severity) as severity
 into source from public.notification_events a left join public.domain_events e on e.user_id=a.user_id and e.id=peer.domain_event_id where a.id=peer.event_id;
 n:=n+1;body:=body||case when n>1 then E'\n\n' else '' end||n||'. '||left(source.title,120)||E'\n'||left(source.body,160);
 if array_position(array['informational','low','medium','high','critical'],source.severity)>array_position(array['informational','low','medium','high','critical'],severity) then severity:=source.severity;end if;
 if n=1 then
 insert into public.notification_digests(id,user_id,channel,frequency,policy_version,destination_id,destination_version,title,body,severity)
 values(batch_id,d.user_id,d.channel,policy->>'mode',(policy->>'policyVersion')::bigint,(policy->'destination'->>'id')::uuid,(policy->'destination'->>'version')::bigint,'Digest','','informational');end if;
 update public.notification_deliveries set status='batched',destination_id=(policy->'destination'->>'id')::uuid,destination_version=(policy->'destination'->>'version')::bigint,error_code=null where id=peer.id;
 insert into public.notification_digest_items values(d.user_id,batch_id,peer.id,n);
 end loop;
 if n=0 then continue;end if;
 title:=initcap(policy->>'mode')||' digest · '||n||case when n=1 then ' update' else ' updates' end;
 update public.notification_digests set title=title,body=body,severity=severity,member_count=n where id=batch_id;
 insert into public.notification_deliveries(id,user_id,digest_id,channel,idempotency_key,destination_id,destination_version)
 values(container,d.user_id,batch_id,d.channel,'digest:'||batch_id,(policy->'destination'->>'id')::uuid,(policy->'destination'->>'version')::bigint) returning * into d;
 end if;
 update public.notification_deliveries set attempts=attempts+1,status='sending',error_code=null,destination_id=(policy->'destination'->>'id')::uuid,destination_version=(policy->'destination'->>'version')::bigint,
 lease_token=gen_random_uuid(),lease_expires_at=clock_timestamp()+make_interval(secs=>p_lease_seconds) where id=d.id returning * into d;
 insert into public.notification_delivery_attempts(user_id,delivery_id,attempt,outcome) values(d.user_id,d.id,d.attempts,'sending');
 if d.digest_id is not null then
 select b.title,b.body,b.severity,'digest'::text as module_id into source from public.notification_digests b where id=d.digest_id;
 else
 select coalesce(e.payload->>'subject',a.title) as title,coalesce(e.payload->>'details',a.body) as body,coalesce(e.payload->>'severity',a.severity) as severity,coalesce(e.module_id,a.module_id) as module_id
 into source from public.notification_events a left join public.domain_events e on e.user_id=a.user_id and e.id=d.domain_event_id where a.id=d.event_id;
 end if;
 result:=result||jsonb_build_array(to_jsonb(d)||jsonb_build_object('title',source.title,'body',source.body,'severity',source.severity,'module_id',source.module_id,'destination',policy->'destination'));
 end loop;
 return result;
end; $$;
create function app_private.check_notification_delivery(p_id uuid,p_token uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.notification_deliveries;p jsonb;started integer;applied integer;
begin
 select * into d from public.notification_deliveries where id=p_id;
 if not found then return jsonb_build_object('action','block','reason','lease_lost');end if;
 perform app_private.notification_lock(d.user_id,d.channel);
 select * into d from public.notification_deliveries where id=p_id and status='sending' and lease_token=p_token and lease_expires_at>clock_timestamp() for update;
 if not found then return jsonb_build_object('action','block','reason','lease_lost');end if;
 begin
 p:=app_private.delivery_policy(p_id,clock_timestamp());
 if p->>'action'='send' then
 update public.notification_delivery_attempts set provider_started_at=clock_timestamp() where delivery_id=p_id and attempt=d.attempts and provider_started_at is null;
 get diagnostics started=row_count;
 update public.notification_deliveries set send_attempts=send_attempts+started where id=p_id and status='sending' and lease_token=p_token and lease_expires_at>clock_timestamp();
 get diagnostics applied=row_count;
 if applied=0 then raise exception 'lease_lost' using errcode='LF001';end if;
 end if;
 return p;
 exception when sqlstate 'LF001' then return jsonb_build_object('action','block','reason','lease_lost');end;
end; $$;
create or replace function app_private.authorize_notification_delivery(p_id uuid,p_token uuid) returns boolean language sql security definer set search_path='' as $$
 select app_private.check_notification_delivery(p_id,p_token)->>'action'='send'; $$;
create or replace function app_private.finish_notification_delivery(p_id uuid,p_token uuid,p_outcome text,p_provider_id text,p_error_code text,p_retryable boolean,p_retry_after_seconds integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare d public.notification_deliveries;state text;applied integer;
begin
 if p_outcome is null or p_outcome not in ('accepted','delivered','failed','blocked','suppressed','deferred') or p_retryable is null or p_retry_after_seconds is null or p_retry_after_seconds not between 0 and 86400 or length(p_error_code)>64 or length(p_provider_id)>512 or (p_outcome in ('accepted','delivered') and coalesce(length(btrim(p_provider_id)),0)=0) then raise exception 'invalid_input' using errcode='22023';end if;
 select * into d from public.notification_deliveries where id=p_id and status='sending' and lease_token=p_token for update;
 if not found or d.lease_expires_at<=clock_timestamp() then return false;end if;
 if p_outcome in ('accepted','delivered') and not exists(select 1 from public.notification_delivery_attempts where delivery_id=p_id and attempt=d.attempts and provider_started_at is not null) then raise exception 'delivery_not_authorized' using errcode='22023';end if;
 state:=case when p_outcome='deferred' or (p_outcome='failed' and p_retryable and d.send_attempts<d.max_attempts and d.failure_attempts+1<d.max_attempts) then 'pending' else p_outcome end;
 begin
 if d.digest_id is not null and state in ('accepted','delivered') then
 update public.notification_deliveries m set status=state,failure_attempts=failure_attempts+case when p_outcome='failed' then 1 else 0 end,provider_message_id=p_provider_id,error_code=null from public.notification_digest_items i where i.digest_id=d.digest_id and i.delivery_id=m.id and m.status='batched';
 end if;
 update public.notification_deliveries set status=state,failure_attempts=failure_attempts+case when p_outcome='failed' then 1 else 0 end,provider_message_id=p_provider_id,error_code=p_error_code,lease_token=null,lease_expires_at=null,
 next_attempt_at=case when state='pending' then clock_timestamp()+greatest(case when p_outcome='deferred' then interval '1 second' else public.job_retry_delay(greatest(send_attempts,failure_attempts+1,1)) end,make_interval(secs=>p_retry_after_seconds)) else next_attempt_at end
 where id=p_id and status='sending' and lease_token=p_token and lease_expires_at>clock_timestamp();
 get diagnostics applied=row_count;if applied=0 then raise exception 'lease_lost' using errcode='LF001';end if;
 update public.notification_delivery_attempts set outcome=p_outcome,finished_at=clock_timestamp(),error_code=p_error_code,provider_message_id=p_provider_id where delivery_id=p_id and attempt=d.attempts;
 -- Member propagation must roll back too if a trigger or late lease change invalidates the fence.
 if exists(select 1 from public.notification_deliveries where id=p_id and status='sending') then raise exception 'lease_lost' using errcode='LF001';end if;
 return true;
 exception when sqlstate 'LF001' then return false;end;
end; $$;
create or replace function app_private.reap_notification_deliveries(p_limit integer) returns integer language plpgsql security definer set search_path='' as $$
declare d public.notification_deliveries;n integer:=0;t timestamptz:=clock_timestamp();
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'invalid_input' using errcode='22023';end if;
 for d in select * from public.notification_deliveries where status='sending' and lease_expires_at<=t order by lease_expires_at limit p_limit for update skip locked loop
 update public.notification_delivery_attempts set outcome='timed_out',finished_at=clock_timestamp(),error_code='lease_expired' where delivery_id=d.id and attempt=d.attempts;
 update public.notification_deliveries set failure_attempts=failure_attempts+1,status=case when send_attempts>=max_attempts or failure_attempts+1>=max_attempts then 'failed' else 'pending' end,lease_token=null,lease_expires_at=null,next_attempt_at=clock_timestamp()+public.job_retry_delay(greatest(send_attempts,failure_attempts+1,1)),error_code='lease_expired' where id=d.id;n:=n+1;
 end loop;return n;
end; $$;
create or replace function app_private.retry_notification_delivery(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();d public.notification_deliveries;
begin
 if u is null then raise exception 'unauthorized' using errcode='42501';end if;
 if not public.consume_api_rate_limit('outbox-retry:'||u,30,60) then raise exception 'rate_limited';end if;
 select * into d from public.notification_deliveries where id=p_id and user_id=u for update;
 if not found then raise exception 'outbox_not_found';end if;
 if d.status not in ('failed','blocked') or greatest(d.send_attempts,d.failure_attempts)>=20 or exists(select 1 from public.notification_digest_items where delivery_id=p_id) then raise exception 'outbox_not_retryable';end if;
 update public.notification_deliveries set status='pending',max_attempts=least(20,greatest(send_attempts,failure_attempts)+5),next_attempt_at=clock_timestamp(),error_code=null where id=p_id;
 insert into public.audit_events(user_id,action,subject_id) values(u,'retry_notification_delivery',p_id::text);return true;
end; $$;

alter table public.notification_preferences enable row level security;
create policy owner_read on public.notification_preferences for select to authenticated using((select auth.uid())=user_id);
revoke all on public.notification_preferences from public,anon,authenticated,service_role;
grant select on public.notification_preferences to authenticated;

alter table public.notification_destinations enable row level security;
create policy owner_read on public.notification_destinations for select to authenticated using((select auth.uid())=user_id);
revoke all on public.notification_destinations from public,anon,authenticated,service_role;
grant select on public.notification_destinations to authenticated;

alter table public.notification_digests enable row level security;
create policy owner_read on public.notification_digests for select to authenticated using((select auth.uid())=user_id);
revoke all on public.notification_digests from public,anon,authenticated,service_role;
grant select on public.notification_digests to authenticated;

alter table public.notification_digest_items enable row level security;
create policy owner_read on public.notification_digest_items for select to authenticated using((select auth.uid())=user_id);
revoke all on public.notification_digest_items from public,anon,authenticated,service_role;
grant select on public.notification_digest_items to authenticated;

alter table app_private.telegram_link_tokens enable row level security;
alter table app_private.telegram_link_updates enable row level security;
revoke all on app_private.telegram_link_tokens,app_private.telegram_link_updates from public,anon,authenticated,service_role;

revoke all on function app_private.update_notification_preferences(bigint,jsonb) from public,anon,authenticated,service_role;
create function public.update_notification_preferences(p_expected_version bigint,p_settings jsonb) returns public.notification_preferences language sql security invoker set search_path='' as $$ select app_private.update_notification_preferences(p_expected_version,p_settings); $$;
revoke all on function public.update_notification_preferences(bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.update_notification_preferences(bigint,jsonb) to authenticated;
grant execute on function app_private.update_notification_preferences(bigint,jsonb) to authenticated;

revoke all on function app_private.set_notification_destination(text,bigint,text,text) from public,anon,authenticated,service_role;
create function public.set_notification_destination(p_channel text,p_expected_version bigint,p_action text,p_token_hash text default null) returns public.notification_destinations language sql security invoker set search_path='' as $$ select app_private.set_notification_destination(p_channel,p_expected_version,p_action,p_token_hash); $$;
revoke all on function public.set_notification_destination(text,bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function public.set_notification_destination(text,bigint,text,text) to authenticated;
grant execute on function app_private.set_notification_destination(text,bigint,text,text) to authenticated;

revoke all on function app_private.consume_telegram_link(bigint,text,text) from public,anon,authenticated,service_role;
create function public.consume_telegram_link(p_update_id bigint,p_token_hash text,p_chat_id text) returns boolean language sql security invoker set search_path='' as $$ select app_private.consume_telegram_link(p_update_id,p_token_hash,p_chat_id); $$;
revoke all on function public.consume_telegram_link(bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function public.consume_telegram_link(bigint,text,text) to service_role;
grant execute on function app_private.consume_telegram_link(bigint,text,text) to service_role;

revoke all on function app_private.check_notification_delivery(uuid,uuid) from public,anon,authenticated,service_role;
create function public.check_notification_delivery(p_id uuid,p_token uuid) returns jsonb language sql security invoker set search_path='' as $$ select app_private.check_notification_delivery(p_id,p_token); $$;
revoke all on function public.check_notification_delivery(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.check_notification_delivery(uuid,uuid) to service_role;
grant execute on function app_private.check_notification_delivery(uuid,uuid) to service_role;

revoke all on function app_private.notification_defaults() from public,anon,authenticated,service_role;

revoke all on function app_private.validate_notification_settings(jsonb) from public,anon,authenticated,service_role;

revoke all on function app_private.notification_lock(uuid,text) from public,anon,authenticated,service_role;

revoke all on function app_private.quiet_end(timestamptz,jsonb) from public,anon,authenticated,service_role;

revoke all on function app_private.digest_due(timestamptz,jsonb,text) from public,anon,authenticated,service_role;

revoke all on function app_private.delivery_policy(uuid,timestamptz) from public,anon,authenticated,service_role;

commit;
