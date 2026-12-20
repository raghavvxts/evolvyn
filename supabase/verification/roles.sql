-- Disposable database-owner verification only. No permanent fixture rows or external sends.
-- SET ROLE exercises native PostgreSQL RLS/auth.uid, not JWT signature validation.
-- All fixture effects are rolled back inside the successful sentinel subtransaction.
do $verification$
declare
 a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();e uuid:=gen_random_uuid();r uuid:=gen_random_uuid();s uuid:=gen_random_uuid();
 j public.jobs;c public.domain_event_consumptions;delivery jsonb;policy jsonb;settings jsonb;table_name text;row_count integer;epoch integer;
 checked_tables integer:=0;denials integer:=0;batch uuid;destination uuid;event_id uuid;delivery_id uuid;result jsonb;job_id uuid;
begin
 begin
  if exists(select 1 from public.jobs) then raise exception 'verification_requires_empty_disposable_queue';end if;
  insert into auth.users(id,email,email_confirmed_at) values(a,'lifeos-role-'||a||'@example.invalid',clock_timestamp()),(b,'lifeos-role-'||b||'@example.invalid',clock_timestamp());
  perform set_config('request.jwt.claim.sub',a::text,true);
  execute 'set local role authenticated';
  perform public.save_module_config('briefing','{"enabled":true,"notifications":{"email":true,"telegram":false}}');
  settings:='{"paused":false,"timeZone":"Asia/Kolkata","minimumSeverity":"informational","quietHours":{"enabled":false,"start":"22:00","end":"07:00"},"criticalBypassQuiet":false,"channels":{"telegram":{"enabled":false,"frequency":"immediate","digestTime":"09:00","weeklyDay":1},"email":{"enabled":true,"frequency":"immediate","digestTime":"09:00","weeklyDay":1}}}';
  perform public.update_notification_preferences(0,settings);
  select id into destination from public.set_notification_destination('email',0,'bind_email');
  begin
   perform public.update_notification_preferences(0,settings);
   raise exception 'stale_version_was_accepted';
  exception when raise_exception then if sqlerrm<>'version_conflict' then raise;end if;end;
  perform public.update_personal_preferences(0,'{"memory":{"enabled":true}}',false);
  select p.epoch into epoch from public.personal_preferences p where user_id=a;
  perform public.save_personal_memory('evidence',e,0,epoch,jsonb_build_object('kind','reading','assistance','none','state','active','title','Synthetic reading fixture','notes','','url',null,'skillKey',null,'scope',null,'observedAt',clock_timestamp()-interval '1 day','expiresAt',null,'approved',true));
  select p.epoch into epoch from public.personal_preferences p where user_id=a;
  perform public.save_personal_memory('records',r,0,epoch,jsonb_build_object('kind','learning','activity','reading','title','Synthetic notes','details','','occurredAt',clock_timestamp()-interval '1 day','approved',true,'evidenceIds',jsonb_build_array(e)));
  if exists(select 1 from public.personal_skill_claims where user_id=a) then raise exception 'reading_promoted_to_skill';end if;
  select p.epoch into epoch from public.personal_preferences p where user_id=a;
  perform public.save_personal_memory('skills',s,0,epoch,'{"skillKey":"python","scope":"syntax","level":"foundation","basis":"self_reported","evidenceId":null,"rubric":null,"rubricVersion":null,"assessmentOutcome":"not_assessed","assessedAt":null,"reviewDueAt":null,"confidence":"low","notes":"Synthetic self report, not proficiency","approved":true}');
  insert into public.resources(user_id,module_id,source,external_id) values(a,'briefing','verification',r::text);
  job_id:=public.enqueue_module_job('briefing',gen_random_uuid()::text);
  execute 'reset role';
  execute 'set local role service_role';
  select * into j from public.claim_jobs(1,60);
  if j.id is distinct from job_id then raise exception 'claim_owner_mismatch';end if;
  if public.complete_job(j.id,gen_random_uuid(),'succeeded','fixture',null,'{}','[]') then raise exception 'stale_lease_accepted';end if;
  if not public.complete_job(j.id,j.lease_token,'succeeded','Synthetic role verification',null,'{"fixture":true}',jsonb_build_array(jsonb_build_object('key','role-test','type','module.finding','version',1,'correlationKey',gen_random_uuid()::text,'payload',jsonb_build_object('subject','Synthetic verification','details','No external provider request','severity','informational','notify',true)))) then raise exception 'completion_failed';end if;
  select * into c from public.claim_domain_consumptions(1,60);
  if not public.finish_domain_consumption(c.id,c.lease_token,true,null) then raise exception 'consumption_failed';end if;
  delivery:=public.claim_notification_deliveries(1,60)->0;
  if delivery is null or (delivery->>'user_id')::uuid<>a or (delivery->'destination'->>'id')::uuid<>destination then raise exception 'destination_binding_failed';end if;
  policy:=public.check_notification_delivery((delivery->>'id')::uuid,(delivery->>'lease_token')::uuid);
  if policy->>'action'<>'send' then raise exception 'policy_denied_fixture';end if;
  if not public.finish_notification_delivery((delivery->>'id')::uuid,(delivery->>'lease_token')::uuid,'blocked',null,'delivery_uncertain',false,0) then raise exception 'delivery_fence_failed';end if;
  execute 'reset role';
  -- Insert a frozen digest fixture as database owner, only inside this rollback scope.
  event_id:=gen_random_uuid();delivery_id:=gen_random_uuid();batch:=gen_random_uuid();
  insert into public.notification_events(id,user_id,module_id,dedupe_key,severity,title,body) values(event_id,a,'briefing',event_id::text,'low','Synthetic digest member','Synthetic details');
  insert into public.notification_deliveries(id,user_id,event_id,channel,status,idempotency_key,destination_id,destination_version) values(delivery_id,a,event_id,'email','batched',delivery_id::text,destination,1);
  insert into public.notification_digests(id,user_id,channel,frequency,policy_version,destination_id,destination_version,title,body,severity) values(batch,a,'email','daily',1,destination,1,'Synthetic digest','Synthetic details','low');
  insert into public.notification_digest_items values(a,batch,delivery_id,1);
  -- Every owner-scoped public table has an actual Alice fixture, not an empty-table false positive.
  foreach table_name in array array['module_configs','jobs','executions','resources','audit_events','personal_preferences','personal_evidence','personal_memory_records','personal_memory_evidence','personal_skill_claims','module_results','domain_events','domain_event_consumptions','domain_event_attempts','notification_events','notification_event_sources','notification_deliveries','notification_delivery_attempts','notification_preferences','notification_destinations','notification_digests','notification_digest_items'] loop
   perform set_config('request.jwt.claim.sub',a::text,true);execute 'set local role authenticated';
   execute format('select count(*) from public.%I where user_id=$1',table_name) into row_count using a;
   if row_count<1 then raise exception 'owner_fixture_not_visible:%',table_name;end if;
   execute 'reset role';perform set_config('request.jwt.claim.sub',b::text,true);execute 'set local role authenticated';
   execute format('select count(*) from public.%I where user_id=$1',table_name) into row_count using a;
   if row_count<>0 then raise exception 'cross_owner_read:%',table_name;end if;
   execute 'reset role';checked_tables:=checked_tables+1;
  end loop;
  perform set_config('request.jwt.claim.sub',a::text,true);execute 'set local role authenticated';
  if (select count(*) from public.personal_skill_profile where user_id=a)<>1 or exists(select 1 from public.personal_skill_profile where readiness<>'self_reported') then raise exception 'skill_view_owner_or_proficiency_failed';end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if exists(select 1 from public.personal_skill_profile where user_id=a) then raise exception 'skill_view_owner_leak';end if;
  perform set_config('request.jwt.claim.sub',a::text,true);
  begin update public.resources set user_id=b where user_id=a;raise exception 'resource_owner_reassignment';exception when insufficient_privilege then denials:=denials+1;end;
  foreach table_name in array array['notification_preferences','notification_destinations','notification_digests','notification_digest_items','personal_memory_records','personal_evidence','jobs','notification_deliveries'] loop
   begin
    execute format('delete from public.%I where user_id=$1',table_name) using a;
    raise exception 'direct_write_allowed:%',table_name;
   exception when insufficient_privilege then denials:=denials+1;end;
  end loop;
  begin perform public.claim_notification_deliveries(1,60);raise exception 'owner_worker_access';exception when insufficient_privilege then denials:=denials+1;end;
  begin perform app_private.delivery_policy((delivery->>'id')::uuid,clock_timestamp());raise exception 'private_helper_access';exception when insufficient_privilege then denials:=denials+1;end;
  begin perform public.retry_notification_delivery((delivery->>'id')::uuid);raise exception 'uncertain_retry_allowed';exception when raise_exception then if sqlerrm<>'outbox_not_retryable' then raise;end if;end;
  perform set_config('request.jwt.claim.sub',b::text,true);
  begin perform public.retry_notification_delivery((delivery->>'id')::uuid);raise exception 'foreign_retry_allowed';exception when raise_exception then if sqlerrm<>'outbox_not_found' then raise;end if;end;
  execute 'reset role';execute 'set local role anon';
  begin perform 1 from public.notification_preferences;raise exception 'anonymous_read_allowed';exception when insufficient_privilege then denials:=denials+1;end;
  execute 'reset role';execute 'set local role service_role';
  begin perform 1 from public.notification_destinations;raise exception 'service_direct_destination_read';exception when insufficient_privilege then denials:=denials+1;end;
  begin perform 1 from public.personal_memory_records;raise exception 'service_memory_read';exception when insufficient_privilege then denials:=denials+1;end;
  execute 'reset role';
  if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and has_function_privilege('authenticated',p.oid,'execute')) then raise exception 'exposed_owner_definer';end if;
  -- Roll back all fixtures and role/settings changes on success as well as failure.
  raise exception 'verification_passed' using errcode='ZV001';
 exception when sqlstate 'ZV001' then null;
 end;
 if exists(select 1 from auth.users where id in (a,b)) then raise exception 'fixture_cleanup_failed';end if;
 result:=jsonb_build_object('status','passed','scope','hosted_native_roles','ownerTables',checked_tables,'ownerViews',1,'permissionDenials',denials,'fixturesRolledBack',true,'jwtValidation','not_tested','externalDelivery','not_tested');
 perform set_config('lifeos.role_verification',result::text,false);
end;
$verification$;
select current_setting('lifeos.role_verification')::jsonb as verification;
