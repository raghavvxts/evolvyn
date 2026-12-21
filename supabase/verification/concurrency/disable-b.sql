do $$
declare peer integer;j public.jobs;s jsonb;until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 loop
  select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729011 and l.objid=5 and l.granted limit 1;
  exit when peer is not null;
  if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;
  perform pg_sleep(0.02);
 end loop;
 if peer=pg_backend_pid() then raise exception 'distinct_session_required';end if;
 select * into j from public.jobs where status='running';
 if j.id is null then raise exception 'running_fixture_required';end if;
   if not exists(select 1 from auth.users where id=j.user_id and email like 'lifeos-auth-%@example.invalid') then raise exception 'fixture_owner_required';end if;
select jsonb_set(config,'{enabled}','false') into s from public.module_configs where user_id=j.user_id and module_id=j.module_id;
 perform set_config('request.jwt.claim.sub',j.user_id::text,true);
 set local role authenticated;
 perform public.save_module_config(j.module_id,s);
 reset role;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','disable_b','pid',pg_backend_pid(),'peerPid',peer,'disabled',true)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
