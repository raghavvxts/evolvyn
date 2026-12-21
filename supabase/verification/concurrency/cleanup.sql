do $$
declare a uuid:='__FIXTURE_A__';b uuid:='__FIXTURE_B__';
begin
 if exists(select 1 from auth.users where id in(a,b) and email is distinct from ('lifeos-auth-'||id::text||'@example.invalid')) then raise exception 'fixture_cleanup_guard';end if;
 -- Remove referencing fixture rows before Auth cascades reach destinations.
 delete from public.notification_deliveries where user_id in(a,b);
 delete from public.notification_digests where user_id in(a,b);
 delete from auth.refresh_tokens where user_id::text in(a::text,b::text);
 delete from auth.sessions where user_id in(a,b);
 delete from auth.users where id in(a,b);
 delete from public.api_rate_limits where position(a::text in key)>0 or position(b::text in key)>0;
 if exists(select 1 from auth.users where id in(a,b)) or exists(select 1 from public.jobs where user_id in(a,b)) then raise exception 'fixture_cleanup_failed';end if;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','cleanup','fixtureUsers',0,'users',(select count(*) from auth.users),'jobs',(select count(*) from public.jobs),'sessions',(select count(*) from auth.sessions),'refreshTokens',(select count(*) from auth.refresh_tokens),'identities',(select count(*) from auth.identities),'preferences',(select count(*) from public.notification_preferences),'auditEvents',(select count(*) from public.audit_events),'rateLimits',(select count(*) from public.api_rate_limits),'executions',(select count(*) from public.executions),'results',(select count(*) from public.module_results),'domainEvents',(select count(*) from public.domain_events),'consumers',(select count(*) from public.domain_event_consumptions),'consumerAttempts',(select count(*) from public.domain_event_attempts),'notifications',(select count(*) from public.notification_events),'deliveries',(select count(*) from public.notification_deliveries),'deliveryAttempts',(select count(*) from public.notification_delivery_attempts),'sources',(select count(*) from public.notification_event_sources),'digests',(select count(*) from public.notification_digests),'digestItems',(select count(*) from public.notification_digest_items),'personalProfiles',(select count(*) from public.personal_preferences),'records',(select count(*) from public.personal_memory_records),'evidence',(select count(*) from public.personal_evidence),'links',(select count(*) from public.personal_memory_evidence),'claims',(select count(*) from public.personal_skill_claims),'configs',(select count(*) from public.module_configs))::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
