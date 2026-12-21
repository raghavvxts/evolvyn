do $$
declare owner_id uuid;ep integer;result jsonb;
begin

 select user_id,epoch into owner_id,ep from public.personal_preferences;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);set local role authenticated;
 result:=public.erase_personal_memory(ep);reset role;
 if (result->>'epoch')::integer<=ep then raise exception 'epoch_reset';end if;
 perform pg_advisory_xact_lock(729012,6);perform pg_sleep(4);
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','memory_erase_a','pid',pg_backend_pid(),'epoch',(result->>'epoch')::integer,'erased',true)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
