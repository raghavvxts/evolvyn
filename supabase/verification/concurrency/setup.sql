-- Runner substitutes generated UUIDs, never user-supplied SQL or credentials.
do $$
declare a uuid:='__FIXTURE_A__';b uuid:='__FIXTURE_B__';settings jsonb;
begin
 perform pg_advisory_xact_lock(729011,0);
 if exists(select 1 from auth.users) or exists(select 1 from public.jobs) or exists(select 1 from public.notification_preferences) then raise exception 'empty_disposable_project_required';end if;
 insert into auth.users(id,email,email_confirmed_at) values(a,'lifeos-auth-'||a||'@example.invalid',clock_timestamp()),(b,'lifeos-auth-'||b||'@example.invalid',clock_timestamp());
 settings:=app_private.notification_defaults();
 perform set_config('request.jwt.claim.sub',a::text,true);
 set local role authenticated;
 perform public.save_module_config('briefing','{"enabled":true,"notifications":{"telegram":false,"email":false}}');
 perform public.update_notification_preferences(0,settings);
 perform public.update_notification_preferences(1,settings);
 perform public.enqueue_module_job('briefing',gen_random_uuid()::text);
 perform public.enqueue_module_job('briefing',gen_random_uuid()::text);
 reset role;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','setup','fixtureUsers',2,'queuedJobs',2)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
