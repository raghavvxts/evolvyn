do $$
declare a uuid:='__FIXTURE_A__';b uuid:='__FIXTURE_B__';
begin
 if exists(select 1 from auth.users where id in(a,b) and email is distinct from ('lifeos-auth-'||id::text||'@example.invalid')) then raise exception 'fixture_cleanup_guard';end if;
 delete from auth.refresh_tokens where user_id::text in(a::text,b::text);
 delete from auth.sessions where user_id in(a,b);
 delete from auth.users where id in(a,b);
 delete from public.api_rate_limits where position(a::text in key)>0 or position(b::text in key)>0;
 if exists(select 1 from auth.users where id in(a,b)) or exists(select 1 from public.jobs where user_id in(a,b)) then raise exception 'fixture_cleanup_failed';end if;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','cleanup','fixtureUsers',0,'users',(select count(*) from auth.users),'jobs',(select count(*) from public.jobs),'sessions',(select count(*) from auth.sessions),'refreshTokens',(select count(*) from auth.refresh_tokens),'identities',(select count(*) from auth.identities),'preferences',(select count(*) from public.notification_preferences),'auditEvents',(select count(*) from public.audit_events),'rateLimits',(select count(*) from public.api_rate_limits))::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
