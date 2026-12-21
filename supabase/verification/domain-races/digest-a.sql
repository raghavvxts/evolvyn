do $$
declare rows jsonb;row jsonb;
begin

 set local role service_role;rows:=public.claim_notification_deliveries(1,120);reset role;
 if jsonb_array_length(rows)<>1 then raise exception 'digest_claim_missing';end if;row:=rows->0;
 if row->>'digest_id' is null then raise exception 'digest_envelope_required';end if;
 perform pg_advisory_xact_lock(729012,3);perform pg_sleep(4);
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','digest_a','pid',pg_backend_pid(),'digestId',row->>'digest_id','claimed',true)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
