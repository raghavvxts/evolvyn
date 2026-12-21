do $$
declare receipt public.domain_event_consumptions;alert uuid;
begin
select c.* into receipt from public.domain_event_consumptions c join public.domain_events e on e.id=c.event_id where e.event_key='consumer-a';
 set local role service_role;
 if not public.finish_domain_consumption(receipt.id,receipt.lease_token,true,null) then raise exception 'consumer_finish_failed';end if;
 reset role;
 select notification_id into alert from public.notification_event_sources where domain_event_id=receipt.event_id;
 perform pg_advisory_xact_lock(729012,1);perform pg_sleep(4);
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','consumer_a','pid',pg_backend_pid(),'notificationId',alert,'completed',true)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
