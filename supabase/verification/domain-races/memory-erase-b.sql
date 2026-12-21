do $$
declare peer integer;owner_id uuid;ep integer;started timestamptz;elapsed numeric;current_ep integer;until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 loop
  select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729012 and l.objid=6 and l.granted limit 1;
  exit when peer is not null;
  if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;perform pg_sleep(0.02);
 end loop;
 if peer=pg_backend_pid() then raise exception 'distinct_session_required';end if;

 select user_id,epoch into owner_id,ep from public.personal_preferences;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);set local role authenticated;started:=clock_timestamp();
 begin
 perform public.save_personal_memory('records',gen_random_uuid(),0,ep,jsonb_build_object('kind','learning','activity','reading','title','Synthetic stale write','details','','occurredAt',clock_timestamp()-interval '1 day','approved',true,'evidenceIds','[]'::jsonb));raise exception 'erased_memory_resurrected';
 exception when raise_exception then if sqlerrm<>'profile_changed' then raise;end if;end;
 elapsed:=extract(epoch from clock_timestamp()-started)*1000;reset role;
 select epoch into current_ep from public.personal_preferences where user_id=owner_id;
 if elapsed<100 or exists(select 1 from public.personal_memory_records) or exists(select 1 from public.personal_evidence) or exists(select 1 from public.personal_skill_claims) or not exists(select 1 from public.personal_preferences where user_id=owner_id and not memory_enabled and career->>'geographicScope'='worldwide' and (career->>'minimumStipend')::integer=0 and (career->>'includeUnpaid')::boolean) then raise exception 'memory_erase_race_failed';end if;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','memory_erase_b','pid',pg_backend_pid(),'peerPid',peer,'waitMs',round(elapsed),'epoch',current_ep,'staleRejected',true,'records',0,'evidence',0,'claims',0,'collectionDisabled',true,'preferencesPreserved',true)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
