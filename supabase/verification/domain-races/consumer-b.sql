do $$
declare receipt public.domain_event_consumptions;alert uuid;peer integer;started timestamptz;elapsed numeric;until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 loop
  select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729012 and l.objid=1 and l.granted limit 1;
  exit when peer is not null;
  if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;perform pg_sleep(0.02);
 end loop;
 if peer=pg_backend_pid() then raise exception 'distinct_session_required';end if;
select c.* into receipt from public.domain_event_consumptions c join public.domain_events e on e.id=c.event_id where e.event_key='consumer-b';
 set local role service_role;started:=clock_timestamp();
 if not public.finish_domain_consumption(receipt.id,receipt.lease_token,true,null) then raise exception 'consumer_finish_failed';end if;
 elapsed:=extract(epoch from clock_timestamp()-started)*1000;reset role;
 select notification_id into alert from public.notification_event_sources where domain_event_id=receipt.event_id;
 if elapsed<100 or (select count(*) from public.notification_events)<>1 or (select count(*) from public.notification_event_sources)<>2 or (select count(*) from public.notification_deliveries)<>1 or (select count(*) from public.domain_event_consumptions where status='succeeded')<>2 then raise exception 'consumer_consolidation_failed';end if;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','consumer_b','pid',pg_backend_pid(),'peerPid',peer,'notificationId',alert,'waitMs',round(elapsed),'alerts',1,'sources',2,'deliveries',1,'completedReceipts',2)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
