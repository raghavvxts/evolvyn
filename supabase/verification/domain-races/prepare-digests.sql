do $$
declare n integer;
begin

 if (select count(*) from public.notification_deliveries where status='pending' and channel='email')<>2 then raise exception 'digest_fixture_deliveries_required';end if;
 update public.notification_deliveries set created_at=clock_timestamp()-interval '2 days',next_attempt_at=clock_timestamp()-interval '1 second' where status='pending';
 get diagnostics n=row_count;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','digest_prepare','deliveries',n)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
