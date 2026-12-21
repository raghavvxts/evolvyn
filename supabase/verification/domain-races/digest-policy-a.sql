do $$
declare delivery public.notification_deliveries;original public.notification_digests;policy jsonb;disabled boolean;until_at timestamptz:=clock_timestamp()+interval '8 seconds';
begin

 select * into delivery from public.notification_deliveries where digest_id is not null and status='sending';select * into original from public.notification_digests where id=delivery.digest_id;
 if delivery.id is null then raise exception 'leased_digest_required';end if;
 perform pg_advisory_xact_lock(729012,4);
 loop
  select not(settings->'channels'->'email'->>'enabled')::boolean into disabled from public.notification_preferences where user_id=delivery.user_id;
  exit when disabled;if clock_timestamp()>until_at then raise exception 'policy_change_not_observed';end if;perform pg_sleep(0.02);
 end loop;
 set local role service_role;policy:=public.check_notification_delivery(delivery.id,delivery.lease_token);
 if policy->>'action'<>'suppress' then raise exception 'revoked_digest_authorized';end if;
 if not public.finish_notification_delivery(delivery.id,delivery.lease_token,'suppressed',null,'channel_disabled',false,0) then raise exception 'digest_suppression_failed';end if;
 reset role;
 if not exists(select 1 from public.notification_digests where id=original.id and body=original.body and destination_id=original.destination_id and destination_version=original.destination_version) or exists(select 1 from public.notification_deliveries where send_attempts<>0 or status in('accepted','delivered','sending')) then raise exception 'frozen_digest_or_delivery_failed';end if;
 perform set_config('lifeos.domain_result',jsonb_build_object('scenario','digest_policy_a','pid',pg_backend_pid(),'suppressed',true,'payloadUnchanged',true,'sendAttempts',0)::text,false);
end $$;
select current_setting('lifeos.domain_result')::jsonb as verification;
