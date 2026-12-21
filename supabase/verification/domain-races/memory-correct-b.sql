do $$
declare peer integer;s public.personal_skill_claims;ep integer;started timestamptz;elapsed numeric;until_at timestamptz:=clock_timestamp()+interval '6 seconds';
begin
 loop
  select l.pid into peer from pg_locks l where l.locktype='advisory' and l.classid=729012 and l.objid=5 and l.granted limit 1;
  exit when peer is not null;
  if clock_timestamp()>until_at then raise exception 'concurrent_peer_not_observed';end if;perform pg_sleep(0.02);
 end loop;
 if peer=pg_backend_pid() then raise exception 'distinct_session_required';end if;

 select * into s from public.personal_skill_claims;select epoch into ep from public.personal_preferences where user_id=s.user_id;
 if s.id is null then raise exception 'old_claim_not_observed';end if;
 perform set_config('request.jwt.claim.sub',s.user_id::text,true);set local role authenticated;started:=clock_timestamp();
 begin
 perform public.save_personal_memory('skills',s.id,s.version,ep,jsonb_build_object('skillKey',s.skill_key,'scope',s.scope,'level',s.level,'basis',s.basis,'evidenceId',s.evidence_id,'rubric',s.rubric,'rubricVersion',s.rubric_version,'assessmentOutcome',s.assessment_outcome,'assessedAt',s.assessed_at,'reviewDueAt',s.review_due_at,'confidence',s.confidence,'notes',s.notes,'approved',true));
 raise exception 'stale_claim_recreated';
 exception when raise_exception then if sqlerrm<>'profile_changed' then raise;end if;end;
 elapsed:=extract(epoch from clock_timestamp()-started)*1000;reset role;
 if elapsed<100 or exists(select 1 from public.personal_skill_claims) or (select count(*) from public.personal_memory_records where activity='reading')<>1 then raise exception 'memory_correction_race_failed';end if;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','memory_correct_b','pid',pg_backend_pid(),'peerPid',peer,'waitMs',round(elapsed),'staleRejected',true,'claims',0,'readingRecords',1)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
