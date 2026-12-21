do $$
declare peer integer;owner_id uuid;v bigint;s jsonb;started timestamptz;wait_ms numeric;until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 loop
  select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729011 and l.objid=4 and l.granted limit 1;
  exit when peer is not null;
  if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;
  perform pg_sleep(0.02);
 end loop;
 if peer=pg_backend_pid() then raise exception 'distinct_session_required';end if;
 select p.user_id,p.version,p.settings into owner_id,v,s from public.notification_preferences p join auth.users u on u.id=p.user_id where u.email like 'lifeos-auth-%@example.invalid';
 if v<>2 then raise exception 'uncommitted_version_not_observed';end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 set local role authenticated;started:=clock_timestamp();
 begin
  perform public.update_notification_preferences(v,s);
  raise exception 'stale_write_was_accepted';
 exception when raise_exception then if sqlerrm<>'version_conflict' then raise;end if;end;
 wait_ms:=extract(epoch from clock_timestamp()-started)*1000;
 reset role;
 if wait_ms<100 then raise exception 'lock_wait_not_observed';end if;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','version_b','pid',pg_backend_pid(),'peerPid',peer,'waitMs',round(wait_ms),'staleWriteRejected',true)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
