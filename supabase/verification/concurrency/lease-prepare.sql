-- Only after the claim and version pairs, on the same isolated fixture queue.
-- Starts one leased fixture; delays the other so the replacement claim is deterministic.
do $$
declare j public.jobs;
begin
 if (select count(*) from public.jobs)<>2 or (select count(*) from public.jobs where status='queued')<>2 or exists(select 1 from public.jobs q join auth.users u on u.id=q.user_id where u.email not like 'lifeos-auth-%@example.invalid') then raise exception 'fixture_queue_required';end if;
 set local role service_role;
 select * into j from public.claim_jobs(1,120);
 reset role;
 if j.id is null then raise exception 'fixture_claim_missing';end if;
 update public.jobs set available_at=clock_timestamp()+interval '30 minutes' where id<>j.id;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','lease_prepare','jobId',j.id,'runningFixtures',1)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
