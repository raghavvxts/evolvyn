-- Disposable verification only. Pair with claim-b.sql on a distinct connection.
-- The advisory marker proves overlap; the successful sentinel rolls the claim back.
do $$
declare j public.jobs;pid integer:=pg_backend_pid();
begin
 begin
  if (select count(*) from public.jobs)<>2 or (select count(*) from public.jobs where status='queued')<>2 or exists(select 1 from public.jobs queued join auth.users u on u.id=queued.user_id where u.email not like 'lifeos-auth-%@example.invalid') then raise exception 'fixture_queue_required';end if;
  set local role service_role;
  select * into j from public.claim_jobs(1,120);
  if j.id is null then raise exception 'first_claim_missing';end if;
  perform pg_advisory_xact_lock(729011,1);
  perform pg_sleep(4);
  raise exception 'rollback_fixture_claim' using errcode='ZC001';
 exception when sqlstate 'ZC001' then null;end;
 perform set_config('lifeos.concurrent_result',jsonb_build_object('scenario','skip_locked_a','pid',pid,'jobId',j.id,'rolledBack',true)::text,false);
end $$;
select current_setting('lifeos.concurrent_result')::jsonb as verification;
