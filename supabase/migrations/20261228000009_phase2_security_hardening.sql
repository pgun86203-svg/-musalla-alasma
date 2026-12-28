-- Phase 1 & Phase 2 Corrective Migration 9: Security Hardening
-- Platform: مصلى الأسماء (Musalla Al-Asma)
--
-- Fixes confirmed audit findings without modifying previously applied migrations:
-- 1. Removes reliance on user-settable GUC `app.bypass_profile_guard` and enforces
--    native PostgreSQL column-level UPDATE privileges on `public.profiles`.
-- 2. Locks `SET search_path = ''` with fully schema-qualified references across
--    trigger functions and SECURITY DEFINER helpers/RPCs.
-- 3. Restricts EXECUTE grants on trigger functions and unused SECURITY DEFINER helpers.
-- 4. Supports activity-specific supervisor uploads on `activity-media` via validated
--    `{department_id}/{activity_id}/{filename}` paths while preserving legacy paths.

-- ============================================================================
-- 1. Column-Level UPDATE Privileges on public.profiles (No GUC Bypass)
-- ============================================================================

revoke update on public.profiles from public, anon, authenticated;
grant update (full_name, avatar_url, preferred_department_id) on public.profiles to authenticated;

-- Harden trigger function: no custom GUC bypass; privileged columns may only be
-- mutated when running as a trusted database owner/admin role (e.g. inside
-- SECURITY DEFINER RPCs or auth triggers).
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin') then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Direct modification of role is forbidden. Use change_user_role RPC.'
      using errcode = '42501';
  end if;

  if new.account_status is distinct from old.account_status
     or new.status_changed_at is distinct from old.status_changed_at
     or new.status_changed_by is distinct from old.status_changed_by
     or new.rejection_reason is distinct from old.rejection_reason then
    raise exception 'Direct modification of account_status is forbidden. Use review_user_account RPC.'
      using errcode = '42501';
  end if;

  if new.phone is distinct from old.phone
     or new.phone_verified_at is distinct from old.phone_verified_at then
    raise exception 'Phone number changes must go through verified SMS OTP auth flow.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ============================================================================
-- 2. Lock SET search_path = '' on Utility, Trigger, and Security Functions
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.timezone('utc', pg_catalog.now());
  return new;
end;
$$;

create or replace function public.normalize_e164_phone(p_raw text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_cleaned text;
begin
  if p_raw is null then
    return null;
  end if;

  v_cleaned := pg_catalog.regexp_replace(pg_catalog.btrim(p_raw), '[\s\-\(\)]+', '', 'g');

  if v_cleaned like '00%' then
    v_cleaned := '+' || pg_catalog.substr(v_cleaned, 3);
  elsif pg_catalog.left(v_cleaned, 1) <> '+' then
    v_cleaned := '+' || v_cleaned;
  end if;

  if v_cleaned !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Invalid E.164 phone number format.' using errcode = '22023';
  end if;

  return v_cleaned;
end;
$$;

create or replace function public.prevent_immutable_record_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Table % is append-only; % operations are forbidden.', tg_table_name, tg_op
    using errcode = '42501';
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
  v_phone text;
  v_dept_id uuid;
begin
  v_phone := public.normalize_e164_phone(
    coalesce(
      nullif(pg_catalog.btrim(new.phone), ''),
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'phone'), '')
    )
  );

  if v_phone is null then
    raise exception 'Phone number is required for registration.' using errcode = '22023';
  end if;

  v_full_name := coalesce(
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    'مستخدم جديد'
  );

  begin
    if nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'preferred_department_id'), '') is not null then
      v_dept_id := (new.raw_user_meta_data ->> 'preferred_department_id')::uuid;
      if not exists (
        select 1 from public.departments where id = v_dept_id and is_active = true
      ) then
        v_dept_id := null;
      end if;
    end if;
  exception when invalid_text_representation then
    v_dept_id := null;
  end;

  insert into public.profiles (
    id,
    full_name,
    phone,
    phone_verified_at,
    role,
    account_status,
    preferred_department_id
  ) values (
    new.id,
    v_full_name,
    v_phone,
    new.phone_confirmed_at,
    'participant'::public.app_role,
    'pending'::public.account_status,
    v_dept_id
  );

  return new;
end;
$$;

-- Sync phone verification timestamp WITHOUT setting any GUC or altering account_status
create or replace function public.sync_phone_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.phone_confirmed_at is distinct from old.phone_confirmed_at then
    update public.profiles
    set phone_verified_at = new.phone_confirmed_at
    where id = new.id;
  end if;
  return new;
end;
$$;

-- Hardened SECURITY DEFINER helpers with SET search_path = ''
create or replace function public.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_account_status()
returns public.account_status
language sql
stable
security definer
set search_path = ''
as $$
  select account_status from public.profiles where id = auth.uid();
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and account_status = 'active'::public.account_status
  );
$$;

create or replace function public.is_active_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and account_status = 'active'::public.account_status
      and role = 'super_admin'::public.app_role
  );
$$;

create or replace function public.can_approve_accounts()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.app_role;
  v_status public.account_status;
  v_allowed jsonb;
begin
  select role, account_status into v_role, v_status
  from public.profiles
  where id = auth.uid();

  if v_status is distinct from 'active'::public.account_status then
    return false;
  end if;

  if v_role = 'super_admin'::public.app_role then
    return true;
  end if;

  select value into v_allowed
  from public.app_settings
  where key = 'account_approval_allowed_roles';

  if v_allowed is null or pg_catalog.jsonb_typeof(v_allowed) <> 'array' then
    return false;
  end if;

  return v_allowed ? v_role::text;
end;
$$;

create or replace function public.has_active_assignment(
  p_department_id uuid,
  p_target_type public.assignment_target_type default 'department',
  p_target_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_assignments sa
    join public.profiles p on p.id = sa.user_id
    where sa.user_id = auth.uid()
      and p.account_status = 'active'::public.account_status
      and sa.status = 'active'::public.assignment_status
      and sa.department_id = p_department_id
      and sa.starts_at <= current_date
      and (sa.ends_at is null or sa.ends_at >= current_date)
      and (
        (
          sa.target_type = 'department'::public.assignment_target_type
          and p.role in ('department_manager'::public.app_role, 'super_admin'::public.app_role)
        )
        or (sa.target_type = p_target_type and sa.target_id is not distinct from p_target_id)
      )
  );
$$;

create or replace function public.can_manage_activity(
  p_department_id uuid,
  p_activity_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_active_super_admin()
    or (
      public.is_active_user()
      and public.current_user_role() = 'department_manager'::public.app_role
      and public.has_active_assignment(p_department_id, 'department'::public.assignment_target_type, null)
    )
    or (
      public.is_active_user()
      and public.current_user_role() = 'supervisor'::public.app_role
      and (
        (
          p_activity_id is not null
          and public.has_active_assignment(p_department_id, 'activity'::public.assignment_target_type, p_activity_id)
        )
        or exists (
          select 1
          from public.staff_assignments sa
          where sa.user_id = auth.uid()
            and sa.department_id = p_department_id
            and sa.status = 'active'::public.assignment_status
            and sa.starts_at <= current_date
            and (sa.ends_at is null or sa.ends_at >= current_date)
            and 'activities.manage' = any(sa.granted_permissions)
        )
      )
    );
$$;

create or replace function public.can_manage_weekly_program(
  p_department_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_active_super_admin()
    or (
      public.is_active_user()
      and public.current_user_role() = 'department_manager'::public.app_role
      and public.has_active_assignment(p_department_id, 'department'::public.assignment_target_type, null)
    )
    or (
      public.is_active_user()
      and public.current_user_role() = 'supervisor'::public.app_role
      and exists (
        select 1
        from public.staff_assignments sa
        where sa.user_id = auth.uid()
          and sa.department_id = p_department_id
          and sa.status = 'active'::public.assignment_status
          and sa.starts_at <= current_date
          and (sa.ends_at is null or sa.ends_at >= current_date)
          and 'weekly_program.manage' = any(sa.granted_permissions)
      )
    );
$$;

-- Update review_user_account & change_user_role to remove obsolete GUC call and use SET search_path = ''
create or replace function public.review_user_account(
  p_target_user_id uuid,
  p_decision public.approval_decision,
  p_reason text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_target public.profiles%rowtype;
  v_new_status public.account_status;
  v_updated public.profiles%rowtype;
begin
  if v_actor_id is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;

  if v_actor_id = p_target_user_id then
    raise exception 'Users cannot approve or modify their own account status.' using errcode = '42501';
  end if;

  if not public.can_approve_accounts() then
    raise exception 'Caller is not authorized to review accounts.' using errcode = '42501';
  end if;

  select * into v_target
  from public.profiles
  where id = p_target_user_id
  for update;

  if not found then
    raise exception 'Target user profile not found.' using errcode = 'P0002';
  end if;

  case p_decision
    when 'approved' then
      if v_target.account_status not in ('pending'::public.account_status, 'rejected'::public.account_status) then
        raise exception 'Only pending or rejected accounts can be approved.' using errcode = '22023';
      end if;
      v_new_status := 'active'::public.account_status;
    when 'rejected' then
      if v_target.account_status <> 'pending'::public.account_status then
        raise exception 'Only pending accounts can be rejected.' using errcode = '22023';
      end if;
      v_new_status := 'rejected'::public.account_status;
    when 'suspended' then
      if v_target.account_status <> 'active'::public.account_status then
        raise exception 'Only active accounts can be suspended.' using errcode = '22023';
      end if;
      v_new_status := 'suspended'::public.account_status;
    when 'reactivated' then
      if v_target.account_status not in ('suspended'::public.account_status, 'deactivated'::public.account_status) then
        raise exception 'Only suspended or deactivated accounts can be reactivated.' using errcode = '22023';
      end if;
      v_new_status := 'active'::public.account_status;
    when 'deactivated' then
      if v_target.account_status not in ('active'::public.account_status, 'suspended'::public.account_status) then
        raise exception 'Only active or suspended accounts can be deactivated.' using errcode = '22023';
      end if;
      v_new_status := 'deactivated'::public.account_status;
  end case;

  if v_target.role = 'super_admin'::public.app_role and not public.is_active_super_admin() then
    raise exception 'Only a super_admin may modify another super_admin account.' using errcode = '42501';
  end if;

  update public.profiles
  set
    account_status = v_new_status,
    rejection_reason = case
      when p_decision = 'rejected'::public.approval_decision then nullif(pg_catalog.btrim(p_reason), '')
      when v_new_status = 'active'::public.account_status then null
      else rejection_reason
    end,
    status_changed_at = pg_catalog.timezone('utc', pg_catalog.now()),
    status_changed_by = v_actor_id
  where id = p_target_user_id
  returning * into v_updated;

  insert into public.account_approval_history (
    user_id, previous_status, new_status, decision, reason, decided_by
  ) values (
    p_target_user_id,
    v_target.account_status,
    v_new_status,
    p_decision,
    nullif(pg_catalog.btrim(p_reason), ''),
    v_actor_id
  );

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, old_values, new_values, metadata
  ) values (
    v_actor_id,
    'account.' || p_decision::text,
    'profile',
    p_target_user_id,
    pg_catalog.jsonb_build_object('account_status', v_target.account_status),
    pg_catalog.jsonb_build_object('account_status', v_new_status),
    pg_catalog.jsonb_build_object('reason', nullif(pg_catalog.btrim(p_reason), ''))
  );

  return v_updated;
end;
$$;

create or replace function public.change_user_role(
  p_target_user_id uuid,
  p_new_role public.app_role,
  p_reason text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_target public.profiles%rowtype;
  v_updated public.profiles%rowtype;
begin
  if v_actor_id is null or not public.is_active_super_admin() then
    raise exception 'Only an active super_admin can change user roles.' using errcode = '42501';
  end if;

  if v_actor_id = p_target_user_id then
    raise exception 'Users cannot modify their own role.' using errcode = '42501';
  end if;

  select * into v_target
  from public.profiles
  where id = p_target_user_id
  for update;

  if not found then
    raise exception 'Target user profile not found.' using errcode = 'P0002';
  end if;

  if v_target.role = p_new_role then
    return v_target;
  end if;

  update public.profiles
  set role = p_new_role
  where id = p_target_user_id
  returning * into v_updated;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, old_values, new_values, metadata
  ) values (
    v_actor_id,
    'role.changed',
    'profile',
    p_target_user_id,
    pg_catalog.jsonb_build_object('role', v_target.role),
    pg_catalog.jsonb_build_object('role', p_new_role),
    pg_catalog.jsonb_build_object('reason', nullif(pg_catalog.btrim(p_reason), ''))
  );

  return v_updated;
end;
$$;

-- ============================================================================
-- 3. Activity-Scoped Media Authorization ({department_id}/{activity_id}/{file})
-- ============================================================================

create or replace function public.can_manage_activity_media_path(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_folders text[];
  v_dept_text text;
  v_act_text text;
  v_dept_id uuid;
  v_activity_id uuid;
  v_uuid_regex constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$';
begin
  if auth.uid() is null or p_object_name is null then
    return false;
  end if;

  v_folders := storage.foldername(p_object_name);
  v_dept_text := v_folders[1];
  v_act_text := v_folders[2];

  if v_dept_text is null or v_dept_text !~ v_uuid_regex then
    return false;
  end if;

  v_dept_id := v_dept_text::uuid;

  -- Scoped path: {department_id}/{activity_id}/{filename}
  if v_act_text is not null and v_act_text ~ v_uuid_regex then
    v_activity_id := v_act_text::uuid;

    -- Verify activity actually belongs to the claimed department to prevent cross-department spoofing
    if not exists (
      select 1
      from public.activities a
      where a.id = v_activity_id
        and a.department_id = v_dept_id
    ) then
      return false;
    end if;

    return public.can_manage_activity(v_dept_id, v_activity_id);
  end if;

  -- Legacy / pre-creation department path: {department_id}/{filename}
  return public.can_manage_activity(v_dept_id, null);
end;
$$;

drop policy if exists "activity_media_select_authenticated" on storage.objects;
drop policy if exists "activity_media_insert_managers" on storage.objects;
drop policy if exists "activity_media_update_managers" on storage.objects;
drop policy if exists "activity_media_delete_managers" on storage.objects;

create policy "activity_media_select_authenticated"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'activity-media'
    and public.is_active_user()
    and (
      exists (
        select 1
        from public.activities a
        where a.image_path = name
          and a.publication_status = 'published'::public.activity_publication_status
          and a.is_archived = false
      )
      or public.can_manage_activity_media_path(name)
    )
  );

create policy "activity_media_insert_managers"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'activity-media'
    and public.can_manage_activity_media_path(name)
  );

create policy "activity_media_update_managers"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'activity-media'
    and public.can_manage_activity_media_path(name)
  )
  with check (
    bucket_id = 'activity-media'
    and public.can_manage_activity_media_path(name)
  );

create policy "activity_media_delete_managers"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'activity-media'
    and public.can_manage_activity_media_path(name)
  );

-- ============================================================================
-- 4. Least-Privilege Function EXECUTE Grants
-- ============================================================================

-- Trigger functions & unused helpers: never directly callable by PUBLIC, anon, or authenticated
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.prevent_profile_privilege_escalation() from public, anon, authenticated;
revoke all on function public.prevent_immutable_record_mutation() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.sync_phone_verification() from public, anon, authenticated;
revoke all on function public.current_account_status() from public, anon, authenticated;

-- Helpers required by RLS/storage policies evaluated under authenticated sessions:
-- revoke from PUBLIC and anon; grant strictly to authenticated.
revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated;

revoke all on function public.is_active_user() from public, anon;
grant execute on function public.is_active_user() to authenticated;

revoke all on function public.is_active_super_admin() from public, anon;
grant execute on function public.is_active_super_admin() to authenticated;

revoke all on function public.can_approve_accounts() from public, anon;
grant execute on function public.can_approve_accounts() to authenticated;

revoke all on function public.has_active_assignment(uuid, public.assignment_target_type, uuid) from public, anon;
grant execute on function public.has_active_assignment(uuid, public.assignment_target_type, uuid) to authenticated;

revoke all on function public.can_manage_activity(uuid, uuid) from public, anon;
grant execute on function public.can_manage_activity(uuid, uuid) to authenticated;

revoke all on function public.can_manage_weekly_program(uuid) from public, anon;
grant execute on function public.can_manage_weekly_program(uuid) to authenticated;

revoke all on function public.can_manage_activity_media_path(text) from public, anon;
grant execute on function public.can_manage_activity_media_path(text) to authenticated;

revoke all on function public.normalize_e164_phone(text) from public, anon;
grant execute on function public.normalize_e164_phone(text) to authenticated;
