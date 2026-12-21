do $$
declare j public.jobs;until_at timestamptz:=clock_timestamp()+interval '8 seconds';disabled boolean;
begin
 select * into j from public.jobs where status='running';
 if j.id is null then raise exception 'running_fixture_required';end if;
 if not exists(select 1 from auth.users where id=j.user_id and email like 'lifeos-auth-%@example.invalid') then raise exception 'fixture_owner_required';end if;
 perform pg_advisory_xact_lock(729011,5);
 loop
  select not enabled into disabled from public.module_configs where user_id=j.user_id and module_id=j.module_id;
  exit when disabled;
  if clock_timestamp()>until_at then raise exception 'module_disable_not_observed';end if;
  perform pg_sleep(0.02);
 end loop;
 set local role service_role;
 if not public.complete_job(j.id,j.lease_token,'succeeded','Disabled fixture',null,'{"fixture":true}','[]') then raise exception 'disabled_completion_failed';end if;
 reset role;
 if exists(select 1 from public.module_results where source_job_id=j.id) or not exists(select 1 from public.jobs where id=j.id and status='cancelled') then raise exception 'disabled_effect_or_state_failed';end if;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','disable_a','pid',pg_backend_pid(),'jobId',j.id,'cancelled',true,'effects',0)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
