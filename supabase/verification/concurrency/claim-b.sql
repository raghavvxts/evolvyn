-- Must observe A's marker before claiming; absence is a failure, never a simulated pass.
do $$
declare peer integer;j public.jobs;pid integer:=pg_backend_pid();until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 begin
  loop
   select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729011 and l.objid=1 and l.granted limit 1;
   exit when peer is not null;
   if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;
   perform pg_sleep(0.02);
  end loop;
  if peer=pid then raise exception 'distinct_session_required';end if;
  set local role service_role;
  select * into j from public.claim_jobs(1,120);
  if j.id is null then raise exception 'skip_locked_claim_missing';end if;
  raise exception 'rollback_fixture_claim' using errcode='ZC001';
 exception when sqlstate 'ZC001' then null;end;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','skip_locked_b','pid',pid,'peerPid',peer,'jobId',j.id,'overlapObserved',true,'rolledBack',true)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
