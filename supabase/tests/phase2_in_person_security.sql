-- Phase 2 Database Security Verification Script
-- Run after applying Phase 1 + Phase 2 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/phase2_in_person_security.sql

begin;

-- 1. Verify RLS is enabled and forced on all Phase 2 tables
do $$
declare
  v_table text;
begin
  for v_table in
    select tablename
    from pg_tables
    where schemaname = 'public'
      and tablename in ('activities', 'weekly_programs', 'weekly_program_sessions')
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

-- 2. Verify Africa/Algiers default timezone setting exists
do $$
declare
  v_tz jsonb;
begin
  select value into v_tz from public.app_settings where key = 'application_timezone';
  if v_tz <> '"Africa/Algiers"'::jsonb then
    raise exception 'Expected default application_timezone to be "Africa/Algiers", got %', v_tz;
  end if;
end;
$$;

-- 3. Verify initial editable weekly program was seeded for in_person
do $$
declare
  v_sessions int;
begin
  select count(*) into v_sessions
  from public.weekly_program_sessions wps
  join public.departments d on d.id = wps.department_id
  where d.code = 'in_person';

  if v_sessions < 6 then
    raise exception 'Expected seeded in_person weekly program sessions, found %', v_sessions;
  end if;
end;
$$;

rollback;
