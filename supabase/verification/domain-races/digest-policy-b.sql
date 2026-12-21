do $$
declare peer integer;owner_id uuid;s jsonb;v bigint;until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 loop
  select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729012 and l.objid=4 and l.granted limit 1;
  exit when peer is not null;
  if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;perform pg_sleep(0.02);
 end loop;
 if peer=pg_backend_pid() then raise exception 'distinct_session_required';end if;

 select user_id,version,jsonb_set(settings,'{channels,email,enabled}','false') into owner_id,v,s from public.notification_preferences;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);set local role authenticated;
 perform public.update_notification_preferences(v,s);reset role;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','digest_policy_b','pid',pg_backend_pid(),'peerPid',peer,'disabled',true)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
