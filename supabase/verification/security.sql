-- Read-only catalog checks for the deployed application schemas, not an RLS test substitute.
-- Execute with a database-owner connection/MCP after applying repository migrations.
select n.nspname as schema_name,c.relname as table_name,c.relrowsecurity as rls_enabled
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','app_private') and c.relkind in ('r','p') order by 1,2;
select n.nspname as schema_name,p.proname,p.prosecdef,p.proconfig
from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','app_private') order by 1,2;
select schemaname,tablename,policyname,roles,cmd,qual,with_check
from pg_catalog.pg_policies where schemaname in ('public','app_private') order by 1,2,3;
select table_schema,table_name,grantee,privilege_type
from information_schema.table_privileges where table_schema in ('public','app_private')
and grantee in ('anon','authenticated','service_role','PUBLIC') order by 1,2,3,4;

select n.nspname as schema_name,c.relname as view_name,c.reloptions
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','app_private') and c.relkind='v' order by 1,2;
select routine_schema,routine_name,grantee,privilege_type
from information_schema.routine_privileges where routine_schema in ('public','app_private')
and grantee in ('anon','authenticated','service_role','PUBLIC') order by 1,2,3,4;
