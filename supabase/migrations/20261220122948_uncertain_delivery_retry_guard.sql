begin;
-- Uncertain external acceptance requires reconciliation, never a blind owner retry.
create or replace function app_private.retry_notification_delivery(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();d public.notification_deliveries;
begin
 if u is null then raise exception 'unauthorized' using errcode='42501';end if;
 if not public.consume_api_rate_limit('outbox-retry:'||u,30,60) then raise exception 'rate_limited';end if;
 select * into d from public.notification_deliveries where id=p_id and user_id=u for update;
 if not found then raise exception 'outbox_not_found';end if;
 if d.error_code in ('delivery_uncertain','legacy_delivery_uncertain') or d.status not in ('failed','blocked') or greatest(d.send_attempts,d.failure_attempts)>=20 or exists(select 1 from public.notification_digest_items where delivery_id=p_id) then raise exception 'outbox_not_retryable';end if;
 update public.notification_deliveries set status='pending',max_attempts=least(20,greatest(send_attempts,failure_attempts)+5),next_attempt_at=clock_timestamp(),error_code=null where id=p_id;
 insert into public.audit_events(user_id,action,subject_id) values(u,'retry_notification_delivery',p_id::text);return true;
end; $$;
commit;
