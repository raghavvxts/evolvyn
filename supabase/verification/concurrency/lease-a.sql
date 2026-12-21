-- A keeps a stale token in local variables; B expires/reaps/reclaims in another session.
do $$
declare j public.jobs;until_at timestamptz:=clock_timestamp()+interval '8 seconds';changed boolean;
begin
 select * into j from public.jobs where status='running';
 if j.id is null then raise exception 'running_fixture_required';end if;
 if not exists(select 1 from auth.users where id=j.user_id and email like 'lifeos-auth-%@example.invalid') then raise exception 'fixture_owner_required';end if;
 perform pg_advisory_xact_lock(729011,2);
 loop
  select lease_token is distinct from j.lease_token and status='running' into changed from public.jobs where id=j.id;
  exit when changed;
  if clock_timestamp()>until_at then raise exception 'replacement_lease_not_observed';end if;
  perform pg_sleep(0.02);
 end loop;
 set local role service_role;
 if public.complete_job(j.id,j.lease_token,'succeeded','Stale fixture',null,'{"fixture":true}','[]') then raise exception 'stale_completion_accepted';end if;
 reset role;
 if exists(select 1 from public.module_results where source_job_id=j.id) then raise exception 'stale_effect_persisted';end if;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','lease_a','pid',pg_backend_pid(),'jobId',j.id,'staleCompletionRejected',true,'effects',0)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
