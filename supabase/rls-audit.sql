-- NEXAFLOW read-only Supabase security audit
-- Run in Supabase Dashboard > SQL Editor using a privileged project role.
-- This script only reads catalog metadata. It does not change data or policies.

-- 1) List public tables and whether RLS is enabled / forced.
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced,
       pg_get_userbyid(c.relowner) as table_owner
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;

-- 2) List policies, roles, commands and expressions.
select schemaname, tablename, policyname, permissive, roles,
       cmd, qual as using_expression, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 3) Show table privileges granted to anon, authenticated and PUBLIC.
select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon','authenticated','PUBLIC')
order by table_name, grantee, privilege_type;

-- 4) Show security-definer functions in public schema for manual review.
select p.proname as function_name,
       pg_get_userbyid(p.proowner) as owner,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
order by p.proname;

-- 5) List public tables that contain a user_id column but have RLS disabled.
select c.relname as table_missing_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
  and not c.relrowsecurity
  and exists (
    select 1 from information_schema.columns col
    where col.table_schema='public'
      and col.table_name=c.relname
      and col.column_name='user_id'
  )
order by c.relname;

-- 6) Expected core tables (when present) should all have RLS enabled.
select expected.table_name,
       coalesce(c.relrowsecurity, false) as rls_enabled,
       coalesce(c.relforcerowsecurity, false) as rls_forced
from (values ('transactions'),('budgets'),('savings_goals'),('categories'),
             ('payment_orders'),('payment_webhook_events')) expected(table_name)
left join pg_class c on c.relname=expected.table_name
left join pg_namespace n on n.oid=c.relnamespace and n.nspname='public'
where c.oid is null or n.nspname='public'
order by expected.table_name;

-- Review notes:
-- * RLS enabled does not prove policies are correct; test with two ordinary
--   authenticated test users and verify cross-user SELECT/UPDATE/DELETE fail.
-- * Table owners and service_role can bypass ordinary RLS in typical Supabase
--   configurations; never expose service_role credentials to the browser.
-- * Do not enable FORCE ROW LEVEL SECURITY blindly: service workflows and
--   migration ownership need review first.
-- * Payment tables need explicit ownership policies and least-privilege grants.
