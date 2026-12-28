-- Phase 1 Migration 4: Row Level Security (RLS) Policies & Privileged Security RPCs

-- ============================================================================
-- 1. Security Helper Functions (SECURITY DEFINER with locked search_path)
-- ============================================================================

create or replace function public.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_account_status()
returns public.account_status
language sql
stable
security definer
set search_path = public
as $$
  select account_status from public.profiles where id = auth.uid();
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and account_status = 'active'
  );
$$;

create or replace function public.is_active_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and account_status = 'active'
      and role = 'super_admin'
  );
$$;

-- Checks whether the current active user's role is included in app_settings.account_approval_allowed_roles
create or replace function public.can_approve_accounts()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role public.app_role;
  v_status public.account_status;
  v_allowed jsonb;
begin
  select role, account_status into v_role, v_status
  from public.profiles
  where id = auth.uid();

  if v_status is distinct from 'active' then
    return false;
  end if;

  if v_role = 'super_admin' then
    return true;
  end if;

  select value into v_allowed
  from public.app_settings
  where key = 'account_approval_allowed_roles';

  if v_allowed is null or jsonb_typeof(v_allowed) <> 'array' then
    return false;
  end if;

  return v_allowed ? v_role::text;
end;
$$;

-- Checks whether an active user holds a valid assignment for a department (and optional target)
create or replace function public.has_active_assignment(
  p_department_id uuid,
  p_target_type public.assignment_target_type default 'department',
  p_target_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff_assignments sa
    join public.profiles p on p.id = sa.user_id
    where sa.user_id = auth.uid()
      and p.account_status = 'active'
      and sa.status = 'active'
      and sa.department_id = p_department_id
      and sa.starts_at <= current_date
      and (sa.ends_at is null or sa.ends_at >= current_date)
      and (
        (sa.target_type = 'department' and p.role in ('department_manager', 'super_admin'))
        or (sa.target_type = p_target_type and sa.target_id is not distinct from p_target_id)
      )
  );
$$;

-- ============================================================================
-- 2. Enable & Force RLS on all Phase 1 tables
-- ============================================================================

alter table public.departments enable row level security;
alter table public.departments force row level security;

alter table public.app_settings enable row level security;
alter table public.app_settings force row level security;

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

alter table public.account_approval_history enable row level security;
alter table public.account_approval_history force row level security;

alter table public.staff_assignments enable row level security;
alter table public.staff_assignments force row level security;

alter table public.audit_logs enable row level security;
alter table public.audit_logs force row level security;

-- ============================================================================
-- 3. RLS Policies
-- ============================================================================

-- departments: readable by authenticated users (needed for registration preference & app shell),
-- writable only by active super_admin.
create policy "departments_select_authenticated"
  on public.departments
  for select
  to authenticated
  using (is_active = true or public.is_active_super_admin());

create policy "departments_manage_super_admin"
  on public.departments
  for all
  to authenticated
  using (public.is_active_super_admin())
  with check (public.is_active_super_admin());

-- app_settings: readable by active staff (super_admin, department_manager, supervisor),
-- writable only by active super_admin (prefer update_app_setting RPC for audit logging).
create policy "app_settings_select_staff"
  on public.app_settings
  for select
  to authenticated
  using (
    public.is_active_user()
    and public.current_user_role() in ('super_admin', 'department_manager', 'supervisor')
  );

create policy "app_settings_manage_super_admin"
  on public.app_settings
  for all
  to authenticated
  using (public.is_active_super_admin())
  with check (public.is_active_super_admin());

-- profiles:
-- 1) Users can always read their own profile (including pending/rejected so the app can render status).
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid());

-- 2) Active super_admins, department_managers, and configured account approvers can read profiles.
-- Ordinary participants and teachers CANNOT list other users' private profiles.
create policy "profiles_select_authorized_reviewers"
  on public.profiles
  for select
  to authenticated
  using (
    public.is_active_super_admin()
    or public.can_approve_accounts()
    or (
      public.is_active_user()
      and public.current_user_role() = 'department_manager'
    )
  );

-- 3) Users can update only their own non-privileged profile fields (privileged columns blocked by trigger).
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid() and account_status in ('pending', 'active'))
  with check (id = auth.uid() and account_status in ('pending', 'active'));

-- account_approval_history:
-- Users can read their own approval history; approvers & super_admins can read all.
-- Direct INSERT/UPDATE/DELETE is denied to all authenticated roles (written only by review_user_account RPC).
create policy "approval_history_select_own"
  on public.account_approval_history
  for select
  to authenticated
  using (user_id = auth.uid());

create policy "approval_history_select_reviewers"
  on public.account_approval_history
  for select
  to authenticated
  using (public.is_active_super_admin() or public.can_approve_accounts());

-- staff_assignments:
-- Staff can read their own assignments; super_admin can read all; department_manager can read assignments in their department.
create policy "staff_assignments_select_own"
  on public.staff_assignments
  for select
  to authenticated
  using (user_id = auth.uid() and public.is_active_user());

create policy "staff_assignments_select_managers"
  on public.staff_assignments
  for select
  to authenticated
  using (
    public.is_active_super_admin()
    or (
      public.is_active_user()
      and public.current_user_role() = 'department_manager'
      and public.has_active_assignment(department_id, 'department', null)
    )
  );

-- audit_logs:
-- Readable only by active super_admin and department_manager.
-- No direct INSERT/UPDATE/DELETE policies exist; written strictly by SECURITY DEFINER RPCs.
create policy "audit_logs_select_admins"
  on public.audit_logs
  for select
  to authenticated
  using (
    public.is_active_user()
    and public.current_user_role() in ('super_admin', 'department_manager')
  );

-- ============================================================================
-- 4. Privileged Security RPCs
-- ============================================================================

-- A. Review user account (approve / reject / suspend / reactivate / deactivate)
create or replace function public.review_user_account(
  p_target_user_id uuid,
  p_decision public.approval_decision,
  p_reason text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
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

  -- Map decision to target status and validate transition
  case p_decision
    when 'approved' then
      if v_target.account_status not in ('pending', 'rejected') then
        raise exception 'Only pending or rejected accounts can be approved.' using errcode = '22023';
      end if;
      v_new_status := 'active';
    when 'rejected' then
      if v_target.account_status <> 'pending' then
        raise exception 'Only pending accounts can be rejected.' using errcode = '22023';
      end if;
      v_new_status := 'rejected';
    when 'suspended' then
      if v_target.account_status <> 'active' then
        raise exception 'Only active accounts can be suspended.' using errcode = '22023';
      end if;
      v_new_status := 'suspended';
    when 'reactivated' then
      if v_target.account_status not in ('suspended', 'deactivated') then
        raise exception 'Only suspended or deactivated accounts can be reactivated.' using errcode = '22023';
      end if;
      v_new_status := 'active';
    when 'deactivated' then
      if v_target.account_status not in ('active', 'suspended') then
        raise exception 'Only active or suspended accounts can be deactivated.' using errcode = '22023';
      end if;
      v_new_status := 'deactivated';
  end case;

  -- Prevent non-super_admin from modifying a super_admin account
  if v_target.role = 'super_admin' and not public.is_active_super_admin() then
    raise exception 'Only a super_admin may modify another super_admin account.' using errcode = '42501';
  end if;

  perform set_config('app.bypass_profile_guard', 'on', true);

  update public.profiles
  set
    account_status = v_new_status,
    rejection_reason = case
      when p_decision = 'rejected' then nullif(trim(p_reason), '')
      when v_new_status = 'active' then null
      else rejection_reason
    end,
    status_changed_at = timezone('utc', now()),
    status_changed_by = v_actor_id
  where id = p_target_user_id
  returning * into v_updated;

  insert into public.account_approval_history (
    user_id,
    previous_status,
    new_status,
    decision,
    reason,
    decided_by
  ) values (
    p_target_user_id,
    v_target.account_status,
    v_new_status,
    p_decision,
    nullif(trim(p_reason), ''),
    v_actor_id
  );

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    old_values,
    new_values,
    metadata
  ) values (
    v_actor_id,
    'account.' || p_decision::text,
    'profile',
    p_target_user_id,
    jsonb_build_object('account_status', v_target.account_status),
    jsonb_build_object('account_status', v_new_status),
    jsonb_build_object('reason', nullif(trim(p_reason), ''))
  );

  return v_updated;
end;
$$;

-- B. Change user role (super_admin only, cannot change own role)
create or replace function public.change_user_role(
  p_target_user_id uuid,
  p_new_role public.app_role,
  p_reason text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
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

  perform set_config('app.bypass_profile_guard', 'on', true);

  update public.profiles
  set role = p_new_role
  where id = p_target_user_id
  returning * into v_updated;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    old_values,
    new_values,
    metadata
  ) values (
    v_actor_id,
    'role.changed',
    'profile',
    p_target_user_id,
    jsonb_build_object('role', v_target.role),
    jsonb_build_object('role', p_new_role),
    jsonb_build_object('reason', nullif(trim(p_reason), ''))
  );

  return v_updated;
end;
$$;

-- C. Create staff assignment (super_admin or department_manager for their assigned department)
create or replace function public.create_staff_assignment(
  p_user_id uuid,
  p_department_id uuid,
  p_target_type public.assignment_target_type default 'department',
  p_target_id uuid default null,
  p_granted_permissions text[] default '{}',
  p_starts_at date default current_date,
  p_ends_at date default null,
  p_notes text default null
)
returns public.staff_assignments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_target_profile public.profiles%rowtype;
  v_created public.staff_assignments%rowtype;
begin
  if v_actor_id is null or not public.is_active_user() then
    raise exception 'Active authenticated user required.' using errcode = '28000';
  end if;

  if not (
    public.is_active_super_admin()
    or (
      public.current_user_role() = 'department_manager'
      and public.has_active_assignment(p_department_id, 'department', null)
    )
  ) then
    raise exception 'Not authorized to create assignments for this department.' using errcode = '42501';
  end if;

  select * into v_target_profile
  from public.profiles
  where id = p_user_id;

  if not found then
    raise exception 'Target staff user not found.' using errcode = 'P0002';
  end if;

  if v_target_profile.account_status <> 'active' then
    raise exception 'Cannot assign an inactive user account.' using errcode = '22023';
  end if;

  if v_target_profile.role = 'participant' then
    raise exception 'Participants cannot receive staff assignments. Promote role first.' using errcode = '22023';
  end if;

  insert into public.staff_assignments (
    user_id,
    department_id,
    target_type,
    target_id,
    granted_permissions,
    starts_at,
    ends_at,
    status,
    notes,
    assigned_by
  ) values (
    p_user_id,
    p_department_id,
    p_target_type,
    p_target_id,
    coalesce(p_granted_permissions, '{}'),
    coalesce(p_starts_at, current_date),
    p_ends_at,
    'active',
    nullif(trim(p_notes), ''),
    v_actor_id
  )
  returning * into v_created;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    new_values
  ) values (
    v_actor_id,
    'assignment.created',
    'staff_assignment',
    v_created.id,
    jsonb_build_object(
      'user_id', v_created.user_id,
      'department_id', v_created.department_id,
      'target_type', v_created.target_type,
      'target_id', v_created.target_id,
      'granted_permissions', v_created.granted_permissions
    )
  );

  return v_created;
end;
$$;

-- D. End a single staff assignment without affecting other assignments or the user account
create or replace function public.end_staff_assignment(
  p_assignment_id uuid,
  p_reason text default null
)
returns public.staff_assignments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_existing public.staff_assignments%rowtype;
  v_updated public.staff_assignments%rowtype;
begin
  if v_actor_id is null or not public.is_active_user() then
    raise exception 'Active authenticated user required.' using errcode = '28000';
  end if;

  select * into v_existing
  from public.staff_assignments
  where id = p_assignment_id
  for update;

  if not found then
    raise exception 'Assignment not found.' using errcode = 'P0002';
  end if;

  if not (
    public.is_active_super_admin()
    or (
      public.current_user_role() = 'department_manager'
      and public.has_active_assignment(v_existing.department_id, 'department', null)
    )
  ) then
    raise exception 'Not authorized to end assignments for this department.' using errcode = '42501';
  end if;

  update public.staff_assignments
  set
    status = 'ended',
    ends_at = coalesce(ends_at, current_date)
  where id = p_assignment_id
  returning * into v_updated;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    old_values,
    new_values,
    metadata
  ) values (
    v_actor_id,
    'assignment.ended',
    'staff_assignment',
    p_assignment_id,
    jsonb_build_object('status', v_existing.status, 'ends_at', v_existing.ends_at),
    jsonb_build_object('status', v_updated.status, 'ends_at', v_updated.ends_at),
    jsonb_build_object('reason', nullif(trim(p_reason), ''))
  );

  return v_updated;
end;
$$;

-- E. Update application setting (super_admin only, audited)
create or replace function public.update_app_setting(
  p_key text,
  p_value jsonb
)
returns public.app_settings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_old jsonb;
  v_updated public.app_settings%rowtype;
begin
  if v_actor_id is null or not public.is_active_super_admin() then
    raise exception 'Only an active super_admin can modify application settings.' using errcode = '42501';
  end if;

  select value into v_old from public.app_settings where key = p_key;

  insert into public.app_settings (key, value, updated_by, updated_at)
  values (p_key, p_value, v_actor_id, timezone('utc', now()))
  on conflict (key) do update
  set
    value = excluded.value,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at
  returning * into v_updated;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    old_values,
    new_values,
    metadata
  ) values (
    v_actor_id,
    'setting.updated',
    'app_setting',
    jsonb_build_object('key', p_key, 'value', v_old),
    jsonb_build_object('key', p_key, 'value', p_value),
    '{}'::jsonb
  );

  return v_updated;
end;
$$;

-- Tighten function execution grants
revoke all on function public.review_user_account(uuid, public.approval_decision, text) from public;
grant execute on function public.review_user_account(uuid, public.approval_decision, text) to authenticated;

revoke all on function public.change_user_role(uuid, public.app_role, text) from public;
grant execute on function public.change_user_role(uuid, public.app_role, text) to authenticated;

revoke all on function public.create_staff_assignment(uuid, uuid, public.assignment_target_type, uuid, text[], date, date, text) from public;
grant execute on function public.create_staff_assignment(uuid, uuid, public.assignment_target_type, uuid, text[], date, date, text) to authenticated;

revoke all on function public.end_staff_assignment(uuid, text) from public;
grant execute on function public.end_staff_assignment(uuid, text) to authenticated;

revoke all on function public.update_app_setting(text, jsonb) from public;
grant execute on function public.update_app_setting(text, jsonb) to authenticated;
