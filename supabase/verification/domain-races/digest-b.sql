do $$
declare peer integer;rows jsonb;until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 loop
  select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729012 and l.objid=3 and l.granted limit 1;
  exit when peer is not null;
  if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;perform pg_sleep(0.02);
 end loop;
 if peer=pg_backend_pid() then raise exception 'distinct_session_required';end if;

 set local role service_role;rows:=public.claim_notification_deliveries(1,120);reset role;
 if jsonb_array_length(rows)<>0 then raise exception 'duplicate_digest_claim';end if;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','digest_b','pid',pg_backend_pid(),'peerPid',peer,'overlapObserved',true,'claimedCount',0)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
