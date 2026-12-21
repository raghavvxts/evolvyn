do $$
declare a uuid:='__FIXTURE_A__';b uuid:='__FIXTURE_B__';settings jsonb;j public.jobs;reading uuid:=gen_random_uuid();evidence uuid:=gen_random_uuid();record_id uuid:=gen_random_uuid();skill uuid:=gen_random_uuid();ep integer;i integer:=0;k text;correlation text;
begin
 perform pg_advisory_xact_lock(729012,0);
 if exists(select 1 from auth.users) or exists(select 1 from public.jobs) or exists(select 1 from public.notification_preferences) or exists(select 1 from public.personal_preferences) then raise exception 'empty_disposable_project_required';end if;
 insert into auth.users(id,email,email_confirmed_at) values(a,'lifeos-auth-'||a||'@example.invalid',clock_timestamp()),(b,'lifeos-auth-'||b||'@example.invalid',clock_timestamp());
 settings:=jsonb_set(jsonb_set(app_private.notification_defaults(),'{channels,email,enabled}','true'),'{channels,email,digestTime}','"00:00"');
 perform set_config('request.jwt.claim.sub',a::text,true);set local role authenticated;
 perform public.save_module_config('briefing','{"enabled":true,"notifications":{"email":true,"telegram":false}}');
 perform public.update_notification_preferences(0,settings);
 perform public.set_notification_destination('email',0,'bind_email');
 perform public.update_personal_preferences(0,'{"memory":{"enabled":true}}',false);
 select p.epoch into ep from public.personal_preferences p where user_id=a;
 perform public.save_personal_memory('evidence',reading,0,ep,jsonb_build_object('kind','reading','assistance','none','state','active','title','Synthetic reading evidence','notes','','url',null,'skillKey',null,'scope',null,'observedAt',clock_timestamp()-interval '1 day','expiresAt',null,'approved',true));
 select p.epoch into ep from public.personal_preferences p where user_id=a;
 perform public.save_personal_memory('records',record_id,0,ep,jsonb_build_object('kind','learning','activity','reading','title','Synthetic reading record','details','','occurredAt',clock_timestamp()-interval '1 day','approved',true,'evidenceIds',jsonb_build_array(reading)));
 if exists(select 1 from public.personal_skill_claims where user_id=a) then raise exception 'reading_promoted';end if;
 select p.epoch into ep from public.personal_preferences p where user_id=a;
 perform public.save_personal_memory('evidence',evidence,0,ep,jsonb_build_object('kind','independent_work','assistance','none','state','active','title','Synthetic independent work','notes','Fixture-only user attestation','url',null,'skillKey','fixture-python','scope','independent parsing','observedAt',clock_timestamp()-interval '1 day','expiresAt',clock_timestamp()+interval '30 days','approved',true));
 select p.epoch into ep from public.personal_preferences p where user_id=a;
 perform public.save_personal_memory('skills',skill,0,ep,jsonb_build_object('skillKey','fixture-python','scope','independent parsing','level','foundation','basis','demonstrated','evidenceId',evidence,'rubric','Synthetic independent parsing assessment','rubricVersion','fixture-v1','assessmentOutcome','passed','assessedAt',clock_timestamp()-interval '1 hour','reviewDueAt',clock_timestamp()+interval '7 days','confidence','medium','notes','Fixture-only user attestation','approved',true));
 for i in 1..3 loop perform public.enqueue_module_job('briefing',gen_random_uuid()::text);end loop;
 reset role;set local role service_role;i:=0;
 for j in select * from public.claim_jobs(3,120) loop
  i:=i+1;k:=case i when 1 then 'consumer-a' when 2 then 'consumer-b' else 'consumer-stale' end;
  correlation:=case when i<=2 then 'fixture:correlated' else 'fixture:replacement' end;
  if not public.complete_job(j.id,j.lease_token,'succeeded','Synthetic domain fixture',null,'{"fixture":true}',jsonb_build_array(jsonb_build_object('key',k,'type','module.finding','version',1,'correlationKey',correlation,'payload',jsonb_build_object('subject','Synthetic '||k,'details','Fixture-only operational finding','severity','medium','notify',true)))) then raise exception 'fixture_job_completion_failed';end if;
 end loop;
 perform public.claim_domain_consumptions(3,120);
 reset role;
 if (select count(*) from public.domain_events)<>3 or (select count(*) from public.domain_event_consumptions where status='running')<>3 then raise exception 'fixture_consumer_setup_failed';end if;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','domain_setup','fixtureUsers',2,'consumers',3,'readingClaims',0)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
