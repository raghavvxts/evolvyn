begin;
-- Private definer implementations; public wrappers retain invoker security.
create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated, service_role;
grant usage on schema app_private to authenticated;

create table public.personal_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version integer not null default 0 check (version >= 0),
  epoch integer not null default 0 check (epoch >= 0),
  career jsonb not null default '{"geographicScope":"worldwide","workArrangements":["remote","onsite","hybrid"],"includeInternational":true,"minimumStipend":0,"includeUnpaid":true,"notificationMode":"balanced"}'::jsonb,
  shopping jsonb not null default '{"enabledCategories":["food_delivery","groceries","electronics","clothing","student_software","travel","movies_entertainment"],"notificationMode":"balanced"}'::jsonb,
  memory_enabled boolean not null default false,
  personalization_enabled boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (not personalization_enabled or memory_enabled)
);
create table public.personal_evidence (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  version integer not null check (version > 0),
  kind text not null check (kind in ('reading','guided_practice','independent_work','assessment','project_artifact')),
  assistance text not null check (assistance in ('none','guided','ai_assisted')),
  state text not null check (state in ('active','disputed','retracted')),
  title text not null check (length(title) <= 200 and length(btrim(title)) >= 1),
  notes text not null default '' check (length(notes) <= 2000),
  url text check (length(url) <= 2048 and url ~ '^https://[^/@[:space:]?#]+([/?#][^[:space:]]*)?$'),
  skill_key text check (length(skill_key) <= 80 and skill_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  scope text check (length(scope) <= 200 and length(btrim(scope)) >= 1),
  observed_at timestamptz not null, expires_at timestamptz,
  verification_status text not null default 'user_reported' check (verification_status = 'user_reported'),
  approved_at timestamptz not null default now(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (user_id,id), check (expires_at is null or expires_at > observed_at)
);
create index personal_evidence_history on public.personal_evidence(user_id,created_at desc,id desc);
create table public.personal_memory_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null, version integer not null check (version > 0),
  kind text not null check (kind in ('learning','struggle','project','technology','opportunity','goal')),
  activity text not null check (activity in ('reading','exploration','guided_practice','independent_practice','assessment','milestone','reflection','plan')),
  title text not null check (length(title) <= 200 and length(btrim(title)) >= 1),
  details text not null default '' check (length(details) <= 2000),
  occurred_at timestamptz not null, approved_at timestamptz not null default now(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (user_id,id)
);
create index personal_memory_history on public.personal_memory_records(user_id,created_at desc,id desc);
create table public.personal_memory_evidence (
  user_id uuid not null, record_id uuid not null, evidence_id uuid not null,
  primary key (user_id,record_id,evidence_id),
  foreign key (user_id,record_id) references public.personal_memory_records(user_id,id) on delete cascade,
  foreign key (user_id,evidence_id) references public.personal_evidence(user_id,id) on delete cascade
);
create index personal_memory_evidence_reverse on public.personal_memory_evidence(user_id,evidence_id);
create table public.personal_skill_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null, version integer not null check (version > 0),
  skill_key text not null check (length(skill_key) <= 80 and skill_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  scope text not null check (length(scope) <= 200 and length(btrim(scope)) >= 1),
  level text not null check (level in ('foundation','intermediate','advanced')),
  basis text not null check (basis in ('self_reported','demonstrated')),
  evidence_id uuid, rubric text check (length(rubric) <= 2000 and length(btrim(rubric)) >= 1),
  rubric_version text check (length(rubric_version) <= 80 and length(btrim(rubric_version)) >= 1),
  assessment_outcome text not null check (assessment_outcome in ('not_assessed','passed','needs_work')),
  assessed_at timestamptz, review_due_at timestamptz,
  assessor text not null default 'user' check (assessor = 'user'),
  confidence text not null check (confidence in ('low','medium','high')),
  notes text not null default '' check (length(notes) <= 2000), approved_at timestamptz not null default now(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (user_id,id), unique (user_id,skill_key,scope),
  foreign key (user_id,evidence_id) references public.personal_evidence(user_id,id) on delete cascade,
  check (review_due_at is null or (assessed_at is not null and review_due_at > assessed_at)),
  check (basis <> 'demonstrated' or (evidence_id is not null and rubric is not null and rubric_version is not null
    and assessment_outcome = 'passed' and assessed_at is not null and review_due_at is not null))
);
create index personal_skill_history on public.personal_skill_claims(user_id,created_at desc,id desc);
create index personal_skill_evidence on public.personal_skill_claims(user_id,evidence_id) where evidence_id is not null;

-- Historical claims remain inspectable, but current readiness always checks expiry.
create view public.personal_skill_profile with (security_invoker=true) as
select s.*, case when s.basis='self_reported' then 'self_reported'
  when s.review_due_at <= now() or e.id is null or e.state <> 'active'
    or (e.expires_at is not null and e.expires_at <= now()) then 'needs_reassessment'
  else 'demonstrated_by_user' end as readiness
from public.personal_skill_claims s left join public.personal_evidence e on e.user_id=s.user_id and e.id=s.evidence_id;
revoke all on public.personal_skill_profile from public,anon,authenticated,service_role;
grant select on public.personal_skill_profile to authenticated;

create function app_private.assert_payload(p_data jsonb, p_keys text[], p_text_keys text[] default '{}')
returns void language plpgsql set search_path = '' as $$
declare v_key text;
begin
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text) > 16384 then raise exception 'invalid_input' using errcode = '22023'; end if;
  if exists(select 1 from jsonb_object_keys(p_data) k where not k = any(p_keys)) then
    raise exception 'invalid_input' using errcode = '22023'; end if;
  foreach v_key in array p_text_keys loop
    if p_data ? v_key and jsonb_typeof(p_data->v_key) not in ('string','null') then
      raise exception 'invalid_input' using errcode = '22023'; end if;
  end loop;
end;
$$;
create function app_private.lock_personal_profile(p_expected_epoch integer default null)
returns public.personal_preferences language plpgsql set search_path = '' as $$
declare v_user uuid := auth.uid(); v_profile public.personal_preferences;
begin
  if v_user is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  insert into public.personal_preferences(user_id) values(v_user) on conflict do nothing;
  select * into v_profile from public.personal_preferences where user_id = v_user for update;
  if p_expected_epoch is not null and v_profile.epoch <> p_expected_epoch then raise exception 'profile_changed'; end if;
  if not public.consume_api_rate_limit('personal:' || v_user::text,60,60) then raise exception 'rate_limited'; end if;
  return v_profile;
end;
$$;

create function app_private.update_personal_preferences(p_expected_version integer,p_patch jsonb,p_reset boolean)
returns public.personal_preferences language plpgsql security definer set search_path = '' as $$
declare v_profile public.personal_preferences; v_key text;
begin
  v_profile := app_private.lock_personal_profile();
  if p_expected_version is null or p_expected_version <> v_profile.version then raise exception 'version_conflict'; end if;
  if p_reset then
    -- Keep monotonic control metadata: deleting it would let old writes match a fresh profile.
    v_profile.career := '{"geographicScope":"worldwide","workArrangements":["remote","onsite","hybrid"],"includeInternational":true,"minimumStipend":0,"includeUnpaid":true,"notificationMode":"balanced"}'::jsonb; v_profile.shopping := '{"enabledCategories":["food_delivery","groceries","electronics","clothing","student_software","travel","movies_entertainment"],"notificationMode":"balanced"}'::jsonb;
    v_profile.memory_enabled := false; v_profile.personalization_enabled := false;
  else
    perform app_private.assert_payload(p_patch,array['career','shopping','memory']);
    if p_patch = '{}'::jsonb then raise exception 'invalid_input' using errcode = '22023'; end if;
    if p_patch ? 'career' then
      perform app_private.assert_payload(p_patch->'career',array['geographicScope','workArrangements','includeInternational','minimumStipend','includeUnpaid','notificationMode']);
      v_profile.career := v_profile.career || (p_patch->'career');
    end if;
    if p_patch ? 'shopping' then
      perform app_private.assert_payload(p_patch->'shopping',array['enabledCategories','notificationMode']);
      v_profile.shopping := v_profile.shopping || (p_patch->'shopping');
    end if;
    if p_patch ? 'memory' then
      perform app_private.assert_payload(p_patch->'memory',array['enabled','personalizationEnabled']);
      foreach v_key in array array['enabled','personalizationEnabled'] loop
        if p_patch->'memory' ? v_key and jsonb_typeof(p_patch->'memory'->v_key) is distinct from 'boolean' then
          raise exception 'invalid_input' using errcode = '22023'; end if;
      end loop;
      v_profile.memory_enabled := coalesce((p_patch->'memory'->>'enabled')::boolean,v_profile.memory_enabled);
      v_profile.personalization_enabled := coalesce((p_patch->'memory'->>'personalizationEnabled')::boolean,v_profile.personalization_enabled);
      if p_patch->'memory'->'personalizationEnabled' = 'true'::jsonb and not v_profile.memory_enabled then raise exception 'invalid_input' using errcode='22023'; end if;
      if not v_profile.memory_enabled then v_profile.personalization_enabled := false; end if;
    end if;
  end if;
  if v_profile.career->'geographicScope' is distinct from '"worldwide"'::jsonb
    or v_profile.career->>'notificationMode' not in ('quiet','balanced','immediate')
    or jsonb_typeof(v_profile.career->'notificationMode') is distinct from 'string'
    or jsonb_typeof(v_profile.career->'minimumStipend') is distinct from 'number'
    or jsonb_typeof(v_profile.career->'includeUnpaid') is distinct from 'boolean'
    or jsonb_typeof(v_profile.career->'includeInternational') is distinct from 'boolean'
    or jsonb_typeof(v_profile.career->'workArrangements') is distinct from 'array'
    or jsonb_typeof(v_profile.shopping->'enabledCategories') is distinct from 'array'
    or jsonb_typeof(v_profile.shopping->'notificationMode') is distinct from 'string'
    or v_profile.shopping->>'notificationMode' not in ('quiet','balanced','immediate')
    then raise exception 'invalid_input' using errcode = '22023'; end if;
  if (v_profile.career->>'minimumStipend')::numeric not between 0 and 1000000000
    or jsonb_array_length(v_profile.career->'workArrangements') not between 1 and 3
    or exists(select 1 from jsonb_array_elements(v_profile.career->'workArrangements') a where a not in ('"remote"'::jsonb,'"onsite"'::jsonb,'"hybrid"'::jsonb))
    or (select count(*) <> count(distinct a) from jsonb_array_elements(v_profile.career->'workArrangements') a)
    or jsonb_array_length(v_profile.shopping->'enabledCategories') > 7
    or exists(select 1 from jsonb_array_elements(v_profile.shopping->'enabledCategories') a where a not in
      ('"food_delivery"'::jsonb,'"groceries"'::jsonb,'"electronics"'::jsonb,'"clothing"'::jsonb,'"student_software"'::jsonb,'"travel"'::jsonb,'"movies_entertainment"'::jsonb))
    or (select count(*) <> count(distinct a) from jsonb_array_elements(v_profile.shopping->'enabledCategories') a)
    or (v_profile.personalization_enabled and not v_profile.memory_enabled)
    then raise exception 'invalid_input' using errcode = '22023'; end if;
  update public.personal_preferences set career=v_profile.career,shopping=v_profile.shopping,
    memory_enabled=v_profile.memory_enabled,personalization_enabled=v_profile.personalization_enabled,
    version=version+1,epoch=epoch+1,updated_at=clock_timestamp() where user_id=v_profile.user_id returning * into v_profile;
  insert into public.audit_events(user_id,action) values(v_profile.user_id,case when p_reset then 'personal.preferences_reset' else 'personal.preferences_updated' end);
  return v_profile;
end;
$$;

create function app_private.enforce_skill_evidence() returns trigger language plpgsql set search_path = '' as $$
declare v_evidence public.personal_evidence;
begin
  if new.basis = 'demonstrated' then
    select * into v_evidence from public.personal_evidence where user_id=new.user_id and id=new.evidence_id;
    if not found or v_evidence.kind not in ('independent_work','assessment','project_artifact')
      or v_evidence.assistance <> 'none' or v_evidence.state <> 'active'
      or length(btrim(v_evidence.notes)) < 10 or (v_evidence.kind='project_artifact' and v_evidence.url is null)
      or v_evidence.skill_key is distinct from new.skill_key or v_evidence.scope is distinct from new.scope
      or v_evidence.observed_at > clock_timestamp() or new.assessed_at > clock_timestamp()
      or new.assessed_at < v_evidence.observed_at or new.review_due_at <= clock_timestamp()
      or (v_evidence.expires_at is not null and v_evidence.expires_at <= clock_timestamp())
      then raise exception 'unsupported_demonstration' using errcode='22023'; end if;
  end if;
  return new;
end;
$$;
create trigger enforce_skill_evidence before insert or update on public.personal_skill_claims
for each row execute function app_private.enforce_skill_evidence();
create function app_private.invalidate_evidence_claims() returns trigger language plpgsql set search_path = '' as $$
begin
  delete from public.personal_skill_claims where user_id=old.user_id and evidence_id=old.id;
  return new;
end;
$$;
create trigger invalidate_evidence_claims after update on public.personal_evidence
for each row execute function app_private.invalidate_evidence_claims();

create function app_private.save_personal_memory(p_collection text,p_id uuid,p_expected_version integer,p_expected_epoch integer,p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_profile public.personal_preferences; v_current integer; v_result jsonb;
begin
  if p_expected_epoch is null or p_expected_version is null or p_expected_version < 0 or p_id is null then
    raise exception 'invalid_input' using errcode='22023'; end if;
  v_profile := app_private.lock_personal_profile(p_expected_epoch);
  if p_item->'approved' is distinct from 'true'::jsonb then raise exception 'approval_required' using errcode='22023'; end if;
  if p_collection='records' then
    select version into v_current from public.personal_memory_records where user_id=v_profile.user_id and id=p_id;
  elsif p_collection='evidence' then
    select version into v_current from public.personal_evidence where user_id=v_profile.user_id and id=p_id;
  elsif p_collection='skills' then
    select version into v_current from public.personal_skill_claims where user_id=v_profile.user_id and id=p_id;
  else raise exception 'invalid_input' using errcode='22023'; end if;
  if coalesce(v_current,0) <> p_expected_version then raise exception 'version_conflict'; end if;
  if v_current is null and not v_profile.memory_enabled then raise exception 'memory_disabled'; end if;
  if p_collection='records' then
    perform app_private.assert_payload(p_item,array['kind','activity','title','details','occurredAt','approved','evidenceIds'],array['kind','activity','title','details','occurredAt']);
    if jsonb_typeof(p_item->'evidenceIds') is distinct from 'array' then raise exception 'invalid_input' using errcode='22023'; end if;
    if jsonb_array_length(p_item->'evidenceIds') > 10 then raise exception 'invalid_input' using errcode='22023'; end if;
    insert into public.personal_memory_records as r(user_id,id,version,kind,activity,title,details,occurred_at)
      values(v_profile.user_id,p_id,1,p_item->>'kind',p_item->>'activity',p_item->>'title',coalesce(p_item->>'details',''),(p_item->>'occurredAt')::timestamptz)
      on conflict(user_id,id) do update set version=r.version+1,kind=excluded.kind,activity=excluded.activity,
        title=excluded.title,details=excluded.details,occurred_at=excluded.occurred_at,approved_at=clock_timestamp(),updated_at=clock_timestamp()
      returning to_jsonb(r) into v_result;
    delete from public.personal_memory_evidence where user_id=v_profile.user_id and record_id=p_id;
    insert into public.personal_memory_evidence(user_id,record_id,evidence_id)
      select v_profile.user_id,p_id,value::uuid from jsonb_array_elements_text(p_item->'evidenceIds');
  elsif p_collection='evidence' then
    perform app_private.assert_payload(p_item,array['kind','assistance','state','title','notes','url','skillKey','scope','observedAt','expiresAt','approved'],array['kind','assistance','state','title','notes','url','skillKey','scope','observedAt','expiresAt']);
    insert into public.personal_evidence as e(user_id,id,version,kind,assistance,state,title,notes,url,skill_key,scope,observed_at,expires_at)
      values(v_profile.user_id,p_id,1,p_item->>'kind',p_item->>'assistance',p_item->>'state',p_item->>'title',coalesce(p_item->>'notes',''),p_item->>'url',p_item->>'skillKey',p_item->>'scope',(p_item->>'observedAt')::timestamptz,(p_item->>'expiresAt')::timestamptz)
      on conflict(user_id,id) do update set version=e.version+1,kind=excluded.kind,assistance=excluded.assistance,state=excluded.state,title=excluded.title,
        notes=excluded.notes,url=excluded.url,skill_key=excluded.skill_key,scope=excluded.scope,observed_at=excluded.observed_at,expires_at=excluded.expires_at,
        approved_at=clock_timestamp(),updated_at=clock_timestamp() returning to_jsonb(e) into v_result;
  else
    perform app_private.assert_payload(p_item,array['skillKey','scope','level','basis','evidenceId','rubric','rubricVersion','assessmentOutcome','assessedAt','reviewDueAt','confidence','notes','approved'],array['skillKey','scope','level','basis','evidenceId','rubric','rubricVersion','assessmentOutcome','assessedAt','reviewDueAt','confidence','notes']);
    insert into public.personal_skill_claims as s(user_id,id,version,skill_key,scope,level,basis,evidence_id,rubric,rubric_version,assessment_outcome,assessed_at,review_due_at,confidence,notes)
      values(v_profile.user_id,p_id,1,p_item->>'skillKey',p_item->>'scope',p_item->>'level',p_item->>'basis',(p_item->>'evidenceId')::uuid,p_item->>'rubric',p_item->>'rubricVersion',p_item->>'assessmentOutcome',(p_item->>'assessedAt')::timestamptz,(p_item->>'reviewDueAt')::timestamptz,p_item->>'confidence',coalesce(p_item->>'notes',''))
      on conflict(user_id,id) do update set version=s.version+1,skill_key=excluded.skill_key,scope=excluded.scope,level=excluded.level,basis=excluded.basis,
        evidence_id=excluded.evidence_id,rubric=excluded.rubric,rubric_version=excluded.rubric_version,assessment_outcome=excluded.assessment_outcome,
        assessed_at=excluded.assessed_at,review_due_at=excluded.review_due_at,confidence=excluded.confidence,notes=excluded.notes,
        approved_at=clock_timestamp(),updated_at=clock_timestamp() returning to_jsonb(s) into v_result;
  end if;
  update public.personal_preferences set epoch=epoch+1,updated_at=clock_timestamp() where user_id=v_profile.user_id returning * into v_profile;
  insert into public.audit_events(user_id,action,subject_id) values(v_profile.user_id,'personal.' || p_collection || '_saved',p_id::text);
  return jsonb_build_object('item',v_result,'epoch',v_profile.epoch);
end;
$$;

create function app_private.delete_personal_memory(p_collection text,p_id uuid,p_expected_version integer,p_expected_epoch integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_profile public.personal_preferences; v_count integer;
begin
  if p_expected_epoch is null or p_expected_version is null or p_expected_version < 1 then raise exception 'invalid_input' using errcode='22023'; end if;
  v_profile := app_private.lock_personal_profile(p_expected_epoch);
  if p_collection='records' then delete from public.personal_memory_records where user_id=v_profile.user_id and id=p_id and version=p_expected_version;
  elsif p_collection='evidence' then delete from public.personal_evidence where user_id=v_profile.user_id and id=p_id and version=p_expected_version;
  elsif p_collection='skills' then delete from public.personal_skill_claims where user_id=v_profile.user_id and id=p_id and version=p_expected_version;
  else raise exception 'invalid_input' using errcode='22023'; end if;
  get diagnostics v_count = row_count;
  if v_count = 0 then raise exception 'version_conflict'; end if;
  update public.personal_preferences set epoch=epoch+1,updated_at=clock_timestamp() where user_id=v_profile.user_id returning * into v_profile;
  insert into public.audit_events(user_id,action,subject_id) values(v_profile.user_id,'personal.' || p_collection || '_deleted',p_id::text);
  return jsonb_build_object('deleted',true,'epoch',v_profile.epoch);
end;
$$;
create function app_private.erase_personal_memory(p_expected_epoch integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_profile public.personal_preferences;
begin
  if p_expected_epoch is null then raise exception 'invalid_input' using errcode='22023'; end if;
  v_profile := app_private.lock_personal_profile(p_expected_epoch);
  delete from public.personal_memory_records where user_id=v_profile.user_id;
  delete from public.personal_skill_claims where user_id=v_profile.user_id;
  delete from public.personal_evidence where user_id=v_profile.user_id;
  update public.personal_preferences set epoch=epoch+1,version=version+1,memory_enabled=false,personalization_enabled=false,
    updated_at=clock_timestamp() where user_id=v_profile.user_id returning * into v_profile;
  insert into public.audit_events(user_id,action) values(v_profile.user_id,'personal.memory_erased');
  return jsonb_build_object('deleted',true,'epoch',v_profile.epoch,'version',v_profile.version);
end;
$$;

create function app_private.export_personal_memory(p_collection text,p_limit integer default 25,p_after_at timestamptz default null,p_after_id uuid default null,p_expected_epoch integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid:=auth.uid(); v_profile public.personal_preferences; v_items jsonb;
begin
  if v_user is null then raise exception 'unauthorized' using errcode='42501'; end if;
  if p_limit is null or p_limit not between 1 and 100 or ((p_after_at is null) <> (p_after_id is null))
    or (p_after_id is not null and p_expected_epoch is null) then raise exception 'invalid_input' using errcode='22023'; end if;
  -- Same per-owner lock as writes: each page has one coherent epoch.
  v_profile := app_private.lock_personal_profile(p_expected_epoch);
  if p_collection='records' then
    select coalesce(jsonb_agg(item order by created_at desc,id desc),'[]') into v_items from (
      select r.created_at,r.id,to_jsonb(r) || jsonb_build_object('evidence_ids',coalesce((select jsonb_agg(l.evidence_id order by l.evidence_id)
        from public.personal_memory_evidence l where l.user_id=r.user_id and l.record_id=r.id),'[]')) as item
      from public.personal_memory_records r where user_id=v_user and (p_after_at is null or (created_at,id) < (p_after_at,p_after_id))
      order by created_at desc,id desc limit p_limit+1) page;
  elsif p_collection='evidence' then
    select coalesce(jsonb_agg(to_jsonb(page) order by created_at desc,id desc),'[]') into v_items from (
      select * from public.personal_evidence where user_id=v_user and (p_after_at is null or (created_at,id) < (p_after_at,p_after_id))
      order by created_at desc,id desc limit p_limit+1) page;
  elsif p_collection='skills' then
    select coalesce(jsonb_agg(to_jsonb(page) order by created_at desc,id desc),'[]') into v_items from (
      select * from public.personal_skill_profile where user_id=v_user and (p_after_at is null or (created_at,id) < (p_after_at,p_after_id))
      order by created_at desc,id desc limit p_limit+1) page;
  else raise exception 'invalid_input' using errcode='22023'; end if;
  return jsonb_build_object('evaluatedAt',now(),'items',v_items,'epoch',v_profile.epoch,'preferences',to_jsonb(v_profile),'collection',p_collection);
end;
$$;

alter table public.personal_preferences enable row level security;
revoke all on public.personal_preferences from public,anon,authenticated,service_role;
grant select on public.personal_preferences to authenticated;
create policy owner_read on public.personal_preferences for select to authenticated using ((select auth.uid())=user_id);

alter table public.personal_evidence enable row level security;
revoke all on public.personal_evidence from public,anon,authenticated,service_role;
grant select on public.personal_evidence to authenticated;
create policy owner_read on public.personal_evidence for select to authenticated using ((select auth.uid())=user_id);

alter table public.personal_memory_records enable row level security;
revoke all on public.personal_memory_records from public,anon,authenticated,service_role;
grant select on public.personal_memory_records to authenticated;
create policy owner_read on public.personal_memory_records for select to authenticated using ((select auth.uid())=user_id);

alter table public.personal_memory_evidence enable row level security;
revoke all on public.personal_memory_evidence from public,anon,authenticated,service_role;
grant select on public.personal_memory_evidence to authenticated;
create policy owner_read on public.personal_memory_evidence for select to authenticated using ((select auth.uid())=user_id);

alter table public.personal_skill_claims enable row level security;
revoke all on public.personal_skill_claims from public,anon,authenticated,service_role;
grant select on public.personal_skill_claims to authenticated;
create policy owner_read on public.personal_skill_claims for select to authenticated using ((select auth.uid())=user_id);

revoke all on all functions in schema app_private from public,anon,authenticated,service_role;

create function public.update_personal_preferences(p_expected_version integer,p_patch jsonb,p_reset boolean default false) returns public.personal_preferences
language sql security invoker set search_path='' as $$ select app_private.update_personal_preferences(p_expected_version,p_patch,p_reset); $$;
revoke all on function public.update_personal_preferences(integer,jsonb,boolean) from public,anon,authenticated,service_role;
grant execute on function public.update_personal_preferences(integer,jsonb,boolean) to authenticated;
grant execute on function app_private.update_personal_preferences(integer,jsonb,boolean) to authenticated;

create function public.save_personal_memory(p_collection text,p_id uuid,p_expected_version integer,p_expected_epoch integer,p_item jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select app_private.save_personal_memory(p_collection,p_id,p_expected_version,p_expected_epoch,p_item); $$;
revoke all on function public.save_personal_memory(text,uuid,integer,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.save_personal_memory(text,uuid,integer,integer,jsonb) to authenticated;
grant execute on function app_private.save_personal_memory(text,uuid,integer,integer,jsonb) to authenticated;

create function public.delete_personal_memory(p_collection text,p_id uuid,p_expected_version integer,p_expected_epoch integer) returns jsonb
language sql security invoker set search_path='' as $$ select app_private.delete_personal_memory(p_collection,p_id,p_expected_version,p_expected_epoch); $$;
revoke all on function public.delete_personal_memory(text,uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.delete_personal_memory(text,uuid,integer,integer) to authenticated;
grant execute on function app_private.delete_personal_memory(text,uuid,integer,integer) to authenticated;

create function public.erase_personal_memory(p_expected_epoch integer) returns jsonb
language sql security invoker set search_path='' as $$ select app_private.erase_personal_memory(p_expected_epoch); $$;
revoke all on function public.erase_personal_memory(integer) from public,anon,authenticated,service_role;
grant execute on function public.erase_personal_memory(integer) to authenticated;
grant execute on function app_private.erase_personal_memory(integer) to authenticated;

create function public.export_personal_memory(p_collection text,p_limit integer default 25,p_after_at timestamptz default null,p_after_id uuid default null,p_expected_epoch integer default null) returns jsonb
language sql security invoker set search_path='' as $$ select app_private.export_personal_memory(p_collection,p_limit,p_after_at,p_after_id,p_expected_epoch); $$;
revoke all on function public.export_personal_memory(text,integer,timestamptz,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.export_personal_memory(text,integer,timestamptz,uuid,integer) to authenticated;
grant execute on function app_private.export_personal_memory(text,integer,timestamptz,uuid,integer) to authenticated;

commit;
