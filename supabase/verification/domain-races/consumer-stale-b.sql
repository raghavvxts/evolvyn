do $$
declare receipt public.domain_event_consumptions;replacement public.domain_event_consumptions;peer integer;until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 loop
  select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729012 and l.objid=2 and l.granted limit 1;
  exit when peer is not null;
  if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;perform pg_sleep(0.02);
 end loop;
 if peer=pg_backend_pid() then raise exception 'distinct_session_required';end if;
select c.* into receipt from public.domain_event_consumptions c join public.domain_events e on e.id=c.event_id where e.event_key='consumer-stale';
 update public.domain_event_consumptions set lease_expires_at=clock_timestamp()-interval '1 second' where id=receipt.id;
 set local role service_role;perform public.reap_domain_consumptions(10);reset role;
 update public.domain_event_consumptions set available_at=clock_timestamp()-interval '1 second' where id=receipt.id;
 set local role service_role;select * into replacement from public.claim_domain_consumptions(1,120);
 if replacement.id is distinct from receipt.id or replacement.lease_token is not distinct from receipt.lease_token then raise exception 'consumer_replacement_failed';end if;
 if not public.finish_domain_consumption(replacement.id,replacement.lease_token,true,null) then raise exception 'replacement_finish_failed';end if;
 reset role;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','consumer_stale_b','pid',pg_backend_pid(),'peerPid',peer,'replacementCompleted',true,'attempts',replacement.attempts)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
