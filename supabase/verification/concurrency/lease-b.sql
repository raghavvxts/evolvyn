do $$
declare peer integer;old_job public.jobs;new_job public.jobs;until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 loop
  select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729011 and l.objid=2 and l.granted limit 1;
  exit when peer is not null;
  if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;
  perform pg_sleep(0.02);
 end loop;
 if peer=pg_backend_pid() then raise exception 'distinct_session_required';end if;
 select * into old_job from public.jobs where status='running';
 if old_job.id is null then raise exception 'running_fixture_required';end if;
   if not exists(select 1 from auth.users where id=old_job.user_id and email like 'lifeos-auth-%@example.invalid') then raise exception 'fixture_owner_required';end if;
update public.jobs set lease_expires_at=clock_timestamp()-interval '1 second' where id=old_job.id;
 set local role service_role;
 perform public.reap_expired_jobs(10);
 reset role;
 update public.jobs set available_at=clock_timestamp()-interval '1 second' where id=old_job.id;
 set local role service_role;
 select * into new_job from public.claim_jobs(1,120);
 reset role;
 if new_job.id is distinct from old_job.id or new_job.lease_token is not distinct from old_job.lease_token then raise exception 'replacement_claim_failed';end if;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','lease_b','pid',pg_backend_pid(),'peerPid',peer,'jobId',new_job.id,'replacementClaimed',true)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
