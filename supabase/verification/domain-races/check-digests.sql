do $$
declare n integer;
begin

 if (select count(*) from public.notification_digests)<>1 or (select count(*) from public.notification_digest_items)<>2 or (select count(*) from public.notification_deliveries where digest_id is not null and status='sending')<>1 or (select count(*) from public.notification_deliveries where status='batched')<>2 then raise exception 'digest_membership_failed';end if;
 if exists(select 1 from public.notification_digests where length(body)>3500 or member_count<>2) then raise exception 'digest_bound_failed';end if;
 perform set_config('lifeos.domain_result','{"scenario":"digest_check","digests":1,"members":2,"activeEnvelopes":1}',false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
