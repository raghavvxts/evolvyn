begin;
-- Hosted advisor identified the three original exposed owner definers.
-- Preserve names, signatures, owner checks, locking and rate limits behind invoker wrappers.
alter function public.save_module_config(text,jsonb) set schema app_private;
alter function public.enqueue_module_job(text,text) set schema app_private;
alter function public.retry_module_job(uuid) set schema app_private;
revoke all on function app_private.save_module_config(text,jsonb),app_private.enqueue_module_job(text,text),app_private.retry_module_job(uuid) from public,anon,authenticated,service_role;
grant execute on function app_private.save_module_config(text,jsonb),app_private.enqueue_module_job(text,text),app_private.retry_module_job(uuid) to authenticated;
create function public.save_module_config(p_module_id text,p_config jsonb) returns public.module_configs
language sql security invoker set search_path='' as $$ select app_private.save_module_config(p_module_id,p_config); $$;
create function public.enqueue_module_job(p_module_id text,p_idempotency_key text) returns uuid
language sql security invoker set search_path='' as $$ select app_private.enqueue_module_job(p_module_id,p_idempotency_key); $$;
create function public.retry_module_job(p_job_id uuid) returns uuid
language sql security invoker set search_path='' as $$ select app_private.retry_module_job(p_job_id); $$;
revoke all on function public.save_module_config(text,jsonb),public.enqueue_module_job(text,text),public.retry_module_job(uuid) from public,anon,authenticated,service_role;
grant execute on function public.save_module_config(text,jsonb),public.enqueue_module_job(text,text),public.retry_module_job(uuid) to authenticated;
commit;
