do $$
declare receipt public.domain_event_consumptions;changed boolean;until_at timestamptz:=clock_timestamp()+interval '8 seconds';
begin
select c.* into receipt from public.domain_event_consumptions c join public.domain_events e on e.id=c.event_id where e.event_key='consumer-stale';
 perform pg_advisory_xact_lock(729012,2);
 loop
  select status='succeeded' and lease_token is distinct from receipt.lease_token into changed from public.domain_event_consumptions where id=receipt.id;
  exit when changed;if clock_timestamp()>until_at then raise exception 'replacement_not_observed';end if;perform pg_sleep(0.02);
 end loop;
 set local role service_role;
 if public.finish_domain_consumption(receipt.id,receipt.lease_token,true,null) then raise exception 'stale_consumer_accepted';end if;
 reset role;
 if (select count(*) from public.notification_event_sources where domain_event_id=receipt.event_id)<>1 then raise exception 'stale_consumer_effects';end if;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','consumer_stale_a','pid',pg_backend_pid(),'staleRejected',true,'sourceCount',1)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
