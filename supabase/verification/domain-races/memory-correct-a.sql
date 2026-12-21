do $$
declare e public.personal_evidence;ep integer;result jsonb;
begin

 select * into e from public.personal_evidence where kind='independent_work';select epoch into ep from public.personal_preferences where user_id=e.user_id;
 perform set_config('request.jwt.claim.sub',e.user_id::text,true);set local role authenticated;
 result:=public.save_personal_memory('evidence',e.id,e.version,ep,jsonb_build_object('kind',e.kind,'assistance',e.assistance,'state','disputed','title',e.title,'notes','Synthetic correction','url',e.url,'skillKey',e.skill_key,'scope',e.scope,'observedAt',e.observed_at,'expiresAt',e.expires_at,'approved',true));
 if exists(select 1 from public.personal_skill_claims where user_id=e.user_id) then raise exception 'claim_invalidation_failed';end if;
 reset role;perform pg_advisory_xact_lock(729012,5);perform pg_sleep(4);
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','memory_correct_a','pid',pg_backend_pid(),'epoch',(result->>'epoch')::integer,'claims',0)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
