-- Phase 1 & Phase 2 Hardening Regression SQL Verification Script
-- Run after applying migrations 000001..000009:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/phase2_hardening_regression.sql

begin;

-- 1. Verify authenticated has column-level UPDATE only on safe profile columns
do $$
begin
  if not has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE') then
    raise exception 'authenticated must retain UPDATE on profiles.full_name';
  end if;
  if not has_column_privilege('authenticated', 'public.profiles', 'avatar_url', 'UPDATE') then
    raise exception 'authenticated must retain UPDATE on profiles.avatar_url';
  end if;
  if not has_column_privilege('authenticated', 'public.profiles', 'preferred_department_id', 'UPDATE') then
    raise exception 'authenticated must retain UPDATE on profiles.preferred_department_id';
  end if;

  if has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE') then
    raise exception 'SECURITY FAILURE: authenticated must NOT have UPDATE on profiles.role';
  end if;
  if has_column_privilege('authenticated', 'public.profiles', 'account_status', 'UPDATE') then
    raise exception 'SECURITY FAILURE: authenticated must NOT have UPDATE on profiles.account_status';
  end if;
  if has_column_privilege('authenticated', 'public.profiles', 'phone', 'UPDATE') then
    raise exception 'SECURITY FAILURE: authenticated must NOT have UPDATE on profiles.phone';
  end if;
  if has_column_privilege('authenticated', 'public.profiles', 'phone_verified_at', 'UPDATE') then
    raise exception 'SECURITY FAILURE: authenticated must NOT have UPDATE on profiles.phone_verified_at';
  end if;
end;
$$;

-- 2. Verify anon cannot execute any SECURITY DEFINER helper function
do $$
declare
  v_sig text;
begin
  for v_sig in
    select unnest(array[
      'public.current_user_role()',
      'public.current_account_status()',
      'public.is_active_user()',
      'public.is_active_super_admin()',
      'public.can_approve_accounts()',
      'public.has_active_assignment(uuid, public.assignment_target_type, uuid)',
      'public.can_manage_activity(uuid, uuid)',
      'public.can_manage_weekly_program(uuid)',
      'public.can_manage_activity_media_path(text)'
    ])
  loop
    if has_function_privilege('anon', v_sig, 'EXECUTE') then
      raise exception 'SECURITY FAILURE: anon must NOT have EXECUTE on %', v_sig;
    end if;
  end loop;
end;
$$;

-- 3. Verify trigger functions & unused helper are not executable by authenticated
do $$
declare
  v_sig text;
begin
  for v_sig in
    select unnest(array[
      'public.set_updated_at()',
      'public.prevent_profile_privilege_escalation()',
      'public.prevent_immutable_record_mutation()',
      'public.handle_new_user()',
      'public.sync_phone_verification()',
      'public.current_account_status()'
    ])
  loop
    if has_function_privilege('authenticated', v_sig, 'EXECUTE') then
      raise exception 'SECURITY FAILURE: authenticated must NOT have EXECUTE on %', v_sig;
    end if;
  end loop;
end;
$$;

-- 4. Verify SET search_path = '' on hardened functions
do $$
declare
  v_fn text;
  v_cfg text[];
begin
  for v_fn in
    select unnest(array[
      'set_updated_at',
      'normalize_e164_phone',
      'prevent_profile_privilege_escalation',
      'prevent_immutable_record_mutation',
      'handle_new_user',
      'sync_phone_verification',
      'current_user_role',
      'is_active_user',
      'is_active_super_admin',
      'can_approve_accounts',
      'has_active_assignment',
      'can_manage_activity',
      'can_manage_weekly_program',
      'can_manage_activity_media_path',
      'review_user_account',
      'change_user_role'
    ])
  loop
    select p.proconfig into v_cfg
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = v_fn
    limit 1;

    if v_cfg is null or not ('search_path=""' = any(v_cfg) or 'search_path=' = any(v_cfg)) then
      raise exception 'SECURITY FAILURE: public.% does not have SET search_path = '''' (got %)', v_fn, v_cfg;
    end if;
  end loop;
end;
$$;

rollback;
