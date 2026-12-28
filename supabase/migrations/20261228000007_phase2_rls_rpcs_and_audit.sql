-- Phase 2 Migration 7: RLS Policies & Audited Security RPCs for Activities & Weekly Programs
-- Reuses Phase 1 security helpers (is_active_user, is_active_super_admin, current_user_role, has_active_assignment).

-- ============================================================================
-- 1. Phase 2 Authorization Helper Functions
-- ============================================================================

-- Checks whether the active caller may manage activities for a department (or specific activity)
create or replace function public.can_manage_activity(
  p_department_id uuid,
  p_activity_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_active_super_admin()
    or (
      public.is_active_user()
      and public.current_user_role() = 'department_manager'
      and public.has_active_assignment(p_department_id, 'department', null)
    )
    or (
      public.is_active_user()
      and public.current_user_role() = 'supervisor'
      and (
        (
          p_activity_id is not null
          and public.has_active_assignment(p_department_id, 'activity', p_activity_id)
        )
        or exists (
          select 1
          from public.staff_assignments sa
          where sa.user_id = auth.uid()
            and sa.department_id = p_department_id
            and sa.status = 'active'
            and sa.starts_at <= current_date
            and (sa.ends_at is null or sa.ends_at >= current_date)
            and 'activities.manage' = any(sa.granted_permissions)
        )
      )
    );
$$;

-- Checks whether the active caller may manage the weekly program for a department
create or replace function public.can_manage_weekly_program(
  p_department_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_active_super_admin()
    or (
      public.is_active_user()
      and public.current_user_role() = 'department_manager'
      and public.has_active_assignment(p_department_id, 'department', null)
    )
    or (
      public.is_active_user()
      and public.current_user_role() = 'supervisor'
      and exists (
        select 1
        from public.staff_assignments sa
        where sa.user_id = auth.uid()
          and sa.department_id = p_department_id
          and sa.status = 'active'
          and sa.starts_at <= current_date
          and (sa.ends_at is null or sa.ends_at >= current_date)
          and 'weekly_program.manage' = any(sa.granted_permissions)
      )
    );
$$;

-- ============================================================================
-- 2. Enable & Force RLS on all Phase 2 tables
-- ============================================================================

alter table public.activities enable row level security;
alter table public.activities force row level security;

alter table public.weekly_programs enable row level security;
alter table public.weekly_programs force row level security;

alter table public.weekly_program_sessions enable row level security;
alter table public.weekly_program_sessions force row level security;

-- ============================================================================
-- 3. RLS Policies
-- ============================================================================

-- activities:
-- Ordinary active users can ONLY read published, non-archived activities.
-- Draft and archived activities are strictly hidden from participants.
create policy "activities_select_published_active_users"
  on public.activities
  for select
  to authenticated
  using (
    public.is_active_user()
    and publication_status = 'published'
    and is_archived = false
  );

-- Authorized managers/supervisors can read all activities (including drafts/archived) in their authorized scope.
create policy "activities_select_managers"
  on public.activities
  for select
  to authenticated
  using (public.can_manage_activity(department_id, id));

-- Direct INSERT/UPDATE/DELETE on activities is denied; all mutations go through audited RPCs.

-- weekly_programs:
create policy "weekly_programs_select_active_users"
  on public.weekly_programs
  for select
  to authenticated
  using (public.is_active_user() and is_active = true);

create policy "weekly_programs_select_managers"
  on public.weekly_programs
  for select
  to authenticated
  using (public.can_manage_weekly_program(department_id));

-- weekly_program_sessions:
create policy "weekly_sessions_select_active_users"
  on public.weekly_program_sessions
  for select
  to authenticated
  using (public.is_active_user() and is_active = true);

create policy "weekly_sessions_select_managers"
  on public.weekly_program_sessions
  for select
  to authenticated
  using (public.can_manage_weekly_program(department_id));

-- ============================================================================
-- 4. Audited Security RPCs — Activities
-- ============================================================================

create or replace function public.create_activity(
  p_department_id uuid,
  p_title text,
  p_description text default '',
  p_image_path text default null,
  p_starts_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_location text default null,
  p_publication_status public.activity_publication_status default 'draft',
  p_registration_status public.activity_registration_status default 'not_applicable',
  p_registration_capacity integer default null
)
returns public.activities
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_created public.activities%rowtype;
begin
  if v_actor_id is null or not public.can_manage_activity(p_department_id, null) then
    raise exception 'Not authorized to create activities for this department.' using errcode = '42501';
  end if;

  insert into public.activities (
    department_id,
    title,
    description,
    image_path,
    starts_at,
    ends_at,
    location,
    publication_status,
    registration_status,
    registration_capacity,
    is_archived,
    created_by
  ) values (
    p_department_id,
    trim(p_title),
    coalesce(trim(p_description), ''),
    nullif(trim(coalesce(p_image_path, '')), ''),
    p_starts_at,
    p_ends_at,
    nullif(trim(coalesce(p_location, '')), ''),
    p_publication_status,
    p_registration_status,
    p_registration_capacity,
    (p_publication_status = 'archived'),
    v_actor_id
  )
  returning * into v_created;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, new_values
  ) values (
    v_actor_id,
    'activity.created',
    'activity',
    v_created.id,
    jsonb_build_object(
      'department_id', v_created.department_id,
      'title', v_created.title,
      'publication_status', v_created.publication_status,
      'registration_status', v_created.registration_status
    )
  );

  return v_created;
end;
$$;

create or replace function public.update_activity(
  p_activity_id uuid,
  p_title text,
  p_description text default '',
  p_image_path text default null,
  p_starts_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_location text default null,
  p_registration_capacity integer default null
)
returns public.activities
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_existing public.activities%rowtype;
  v_updated public.activities%rowtype;
begin
  select * into v_existing
  from public.activities
  where id = p_activity_id
  for update;

  if not found then
    raise exception 'Activity not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_activity(v_existing.department_id, v_existing.id) then
    raise exception 'Not authorized to edit this activity.' using errcode = '42501';
  end if;

  update public.activities
  set
    title = trim(p_title),
    description = coalesce(trim(p_description), ''),
    image_path = coalesce(nullif(trim(coalesce(p_image_path, '')), ''), image_path),
    starts_at = p_starts_at,
    ends_at = p_ends_at,
    location = nullif(trim(coalesce(p_location, '')), ''),
    registration_capacity = p_registration_capacity
  where id = p_activity_id
  returning * into v_updated;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, old_values, new_values
  ) values (
    v_actor_id,
    'activity.updated',
    'activity',
    p_activity_id,
    jsonb_build_object('title', v_existing.title, 'starts_at', v_existing.starts_at, 'location', v_existing.location),
    jsonb_build_object('title', v_updated.title, 'starts_at', v_updated.starts_at, 'location', v_updated.location)
  );

  return v_updated;
end;
$$;

create or replace function public.set_activity_publication_status(
  p_activity_id uuid,
  p_publication_status public.activity_publication_status
)
returns public.activities
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_existing public.activities%rowtype;
  v_updated public.activities%rowtype;
begin
  select * into v_existing
  from public.activities
  where id = p_activity_id
  for update;

  if not found then
    raise exception 'Activity not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_activity(v_existing.department_id, v_existing.id) then
    raise exception 'Not authorized to change publication status for this activity.' using errcode = '42501';
  end if;

  update public.activities
  set
    publication_status = p_publication_status,
    is_archived = (p_publication_status = 'archived')
  where id = p_activity_id
  returning * into v_updated;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, old_values, new_values
  ) values (
    v_actor_id,
    'activity.publication_' || p_publication_status::text,
    'activity',
    p_activity_id,
    jsonb_build_object('publication_status', v_existing.publication_status, 'is_archived', v_existing.is_archived),
    jsonb_build_object('publication_status', v_updated.publication_status, 'is_archived', v_updated.is_archived)
  );

  return v_updated;
end;
$$;

-- Registration status is updated independently of publication status
create or replace function public.set_activity_registration_status(
  p_activity_id uuid,
  p_registration_status public.activity_registration_status
)
returns public.activities
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_existing public.activities%rowtype;
  v_updated public.activities%rowtype;
begin
  select * into v_existing
  from public.activities
  where id = p_activity_id
  for update;

  if not found then
    raise exception 'Activity not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_activity(v_existing.department_id, v_existing.id) then
    raise exception 'Not authorized to change registration status for this activity.' using errcode = '42501';
  end if;

  update public.activities
  set registration_status = p_registration_status
  where id = p_activity_id
  returning * into v_updated;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, old_values, new_values
  ) values (
    v_actor_id,
    'activity.registration_' || p_registration_status::text,
    'activity',
    p_activity_id,
    jsonb_build_object('registration_status', v_existing.registration_status),
    jsonb_build_object('registration_status', v_updated.registration_status)
  );

  return v_updated;
end;
$$;

-- ============================================================================
-- 5. Audited Security RPCs — Weekly Program Sessions
-- ============================================================================

create or replace function public.create_weekly_program_session(
  p_program_id uuid,
  p_title text,
  p_day_of_week smallint,
  p_description text default null,
  p_start_time time default null,
  p_end_time time default null,
  p_time_label_ar text default null,
  p_location text default null,
  p_display_order integer default 0
)
returns public.weekly_program_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_program public.weekly_programs%rowtype;
  v_created public.weekly_program_sessions%rowtype;
begin
  select * into v_program from public.weekly_programs where id = p_program_id;
  if not found then
    raise exception 'Weekly program not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_weekly_program(v_program.department_id) then
    raise exception 'Not authorized to manage this weekly program.' using errcode = '42501';
  end if;

  insert into public.weekly_program_sessions (
    program_id,
    department_id,
    title,
    description,
    day_of_week,
    start_time,
    end_time,
    time_label_ar,
    location,
    is_active,
    display_order
  ) values (
    p_program_id,
    v_program.department_id,
    trim(p_title),
    nullif(trim(coalesce(p_description, '')), ''),
    p_day_of_week,
    p_start_time,
    p_end_time,
    nullif(trim(coalesce(p_time_label_ar, '')), ''),
    nullif(trim(coalesce(p_location, '')), ''),
    true,
    greatest(coalesce(p_display_order, 0), 0)
  )
  returning * into v_created;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, new_values
  ) values (
    v_actor_id,
    'weekly_session.created',
    'weekly_program_session',
    v_created.id,
    jsonb_build_object(
      'program_id', v_created.program_id,
      'title', v_created.title,
      'day_of_week', v_created.day_of_week,
      'start_time', v_created.start_time,
      'time_label_ar', v_created.time_label_ar
    )
  );

  return v_created;
end;
$$;

create or replace function public.update_weekly_program_session(
  p_session_id uuid,
  p_title text,
  p_day_of_week smallint,
  p_description text default null,
  p_start_time time default null,
  p_end_time time default null,
  p_time_label_ar text default null,
  p_location text default null,
  p_display_order integer default null
)
returns public.weekly_program_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_existing public.weekly_program_sessions%rowtype;
  v_updated public.weekly_program_sessions%rowtype;
begin
  select * into v_existing
  from public.weekly_program_sessions
  where id = p_session_id
  for update;

  if not found then
    raise exception 'Weekly session not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_weekly_program(v_existing.department_id) then
    raise exception 'Not authorized to edit this weekly program session.' using errcode = '42501';
  end if;

  update public.weekly_program_sessions
  set
    title = trim(p_title),
    description = nullif(trim(coalesce(p_description, '')), ''),
    day_of_week = p_day_of_week,
    start_time = p_start_time,
    end_time = p_end_time,
    time_label_ar = nullif(trim(coalesce(p_time_label_ar, '')), ''),
    location = nullif(trim(coalesce(p_location, '')), ''),
    display_order = coalesce(p_display_order, display_order)
  where id = p_session_id
  returning * into v_updated;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, old_values, new_values
  ) values (
    v_actor_id,
    'weekly_session.updated',
    'weekly_program_session',
    p_session_id,
    jsonb_build_object('title', v_existing.title, 'day_of_week', v_existing.day_of_week, 'start_time', v_existing.start_time),
    jsonb_build_object('title', v_updated.title, 'day_of_week', v_updated.day_of_week, 'start_time', v_updated.start_time)
  );

  return v_updated;
end;
$$;

create or replace function public.set_weekly_session_active(
  p_session_id uuid,
  p_is_active boolean
)
returns public.weekly_program_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_existing public.weekly_program_sessions%rowtype;
  v_updated public.weekly_program_sessions%rowtype;
begin
  select * into v_existing
  from public.weekly_program_sessions
  where id = p_session_id
  for update;

  if not found then
    raise exception 'Weekly session not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_weekly_program(v_existing.department_id) then
    raise exception 'Not authorized to change session status.' using errcode = '42501';
  end if;

  update public.weekly_program_sessions
  set is_active = p_is_active
  where id = p_session_id
  returning * into v_updated;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, old_values, new_values
  ) values (
    v_actor_id,
    case when p_is_active then 'weekly_session.reactivated' else 'weekly_session.disabled' end,
    'weekly_program_session',
    p_session_id,
    jsonb_build_object('is_active', v_existing.is_active),
    jsonb_build_object('is_active', v_updated.is_active)
  );

  return v_updated;
end;
$$;

create or replace function public.reorder_weekly_program_sessions(
  p_program_id uuid,
  p_session_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := auth.uid();
  v_program public.weekly_programs%rowtype;
  v_idx integer;
begin
  select * into v_program from public.weekly_programs where id = p_program_id;
  if not found then
    raise exception 'Weekly program not found.' using errcode = 'P0002';
  end if;

  if v_actor_id is null or not public.can_manage_weekly_program(v_program.department_id) then
    raise exception 'Not authorized to reorder sessions for this weekly program.' using errcode = '42501';
  end if;

  for v_idx in 1 .. coalesce(array_length(p_session_ids, 1), 0) loop
    update public.weekly_program_sessions
    set display_order = v_idx
    where id = p_session_ids[v_idx]
      and program_id = p_program_id;
  end loop;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, new_values
  ) values (
    v_actor_id,
    'weekly_session.reordered',
    'weekly_program',
    p_program_id,
    jsonb_build_object('ordered_session_ids', p_session_ids)
  );
end;
$$;

-- Tighten function execution grants
revoke all on function public.create_activity(uuid, text, text, text, timestamptz, timestamptz, text, public.activity_publication_status, public.activity_registration_status, integer) from public;
grant execute on function public.create_activity(uuid, text, text, text, timestamptz, timestamptz, text, public.activity_publication_status, public.activity_registration_status, integer) to authenticated;

revoke all on function public.update_activity(uuid, text, text, text, timestamptz, timestamptz, text, integer) from public;
grant execute on function public.update_activity(uuid, text, text, text, timestamptz, timestamptz, text, integer) to authenticated;

revoke all on function public.set_activity_publication_status(uuid, public.activity_publication_status) from public;
grant execute on function public.set_activity_publication_status(uuid, public.activity_publication_status) to authenticated;

revoke all on function public.set_activity_registration_status(uuid, public.activity_registration_status) from public;
grant execute on function public.set_activity_registration_status(uuid, public.activity_registration_status) to authenticated;

revoke all on function public.create_weekly_program_session(uuid, text, smallint, text, time, time, text, text, integer) from public;
grant execute on function public.create_weekly_program_session(uuid, text, smallint, text, time, time, text, text, integer) to authenticated;

revoke all on function public.update_weekly_program_session(uuid, text, smallint, text, time, time, text, text, integer) from public;
grant execute on function public.update_weekly_program_session(uuid, text, smallint, text, time, time, text, text, integer) to authenticated;

revoke all on function public.set_weekly_session_active(uuid, boolean) from public;
grant execute on function public.set_weekly_session_active(uuid, boolean) to authenticated;

revoke all on function public.reorder_weekly_program_sessions(uuid, uuid[]) from public;
grant execute on function public.reorder_weekly_program_sessions(uuid, uuid[]) to authenticated;
