-- Commits one fixture preference version while B waits on the owner lock.
do $$
declare owner_id uuid;v bigint;s jsonb;
begin
 select p.user_id,p.version,p.settings into owner_id,v,s from public.notification_preferences p join auth.users u on u.id=p.user_id where u.email like 'lifeos-auth-%@example.invalid';
 if owner_id is null or v<>2 then raise exception 'fixture_preference_version_required';end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 set local role authenticated;
 perform public.update_notification_preferences(v,s);
 reset role;
 perform pg_advisory_xact_lock(729011,4);
 perform pg_sleep(4);
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','version_a','pid',pg_backend_pid(),'committedVersion',v+1)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
