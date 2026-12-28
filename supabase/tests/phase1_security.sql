-- Phase 1 Database Security Verification Script
-- Run against a local Supabase Postgres instance after applying migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/phase1_security.sql

begin;

-- 1. Verify RLS is enabled and forced on all public tables
do $$
declare
  v_table text;
begin
  for v_table in
    select tablename
    from pg_tables
    where schemaname = 'public'
      and tablename in (
        'departments',
        'app_settings',
        'profiles',
        'account_approval_history',
        'staff_assignments',
        'audit_logs'
      )
  loop
    if not exists (
      select 1
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = v_table
        and c.relrowsecurity = true
        and c.relforcerowsecurity = true
    ) then
      raise exception 'RLS is not enabled & forced on public.%', v_table;
    end if;
  end loop;
end;
$$;

-- 2. Verify departments exist
do $$
begin
  if (select count(*) from public.departments where code in ('in_person', 'online_quran')) <> 2 then
    raise exception 'Expected both in_person and online_quran departments to exist';
  end if;
end;
$$;

-- 3. Verify safe default for account_approval_allowed_roles
do $$
declare
  v_val jsonb;
begin
  select value into v_val from public.app_settings where key = 'account_approval_allowed_roles';
  if v_val <> '["super_admin"]'::jsonb then
    raise exception 'Expected default account_approval_allowed_roles to be ["super_admin"], got %', v_val;
  end if;
end;
$$;

rollback;
