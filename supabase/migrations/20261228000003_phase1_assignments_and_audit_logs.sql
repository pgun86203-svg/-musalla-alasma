-- Phase 1 Migration 3: Staff Assignments & Immutable Audit Logs

-- 1. Staff assignments: separates ROLE (general authority) from ASSIGNMENT (specific scope).
-- One teacher/supervisor account can hold multiple simultaneous assignments across departments.
-- Ending one assignment never affects other assignments or the user account.
create table public.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete restrict,
  target_type public.assignment_target_type not null default 'department',
  target_id uuid,
  granted_permissions text[] not null default '{}',
  starts_at date not null default current_date,
  ends_at date,
  status public.assignment_status not null default 'active',
  notes text,
  assigned_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_assignment_dates check (ends_at is null or ends_at >= starts_at),
  constraint chk_assignment_target_consistency check (
    (target_type = 'department' and target_id is null)
    or (target_type <> 'department' and target_id is not null)
  )
);

create index idx_staff_assignments_user_status on public.staff_assignments (user_id, status);
create index idx_staff_assignments_department on public.staff_assignments (department_id, status);
create index idx_staff_assignments_target on public.staff_assignments (target_type, target_id)
  where target_id is not null;

-- Prevent duplicate active assignments for the exact same user + department + target
create unique index uq_staff_assignments_active_scope
  on public.staff_assignments (user_id, department_id, target_type, coalesce(target_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where status = 'active';

create trigger trg_staff_assignments_updated_at
before update on public.staff_assignments
for each row execute function public.set_updated_at();

-- 2. Audit logs (append-only security & administrative ledger)
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (char_length(trim(action)) >= 3),
  entity_type text not null check (char_length(trim(entity_type)) >= 2),
  entity_id uuid,
  old_values jsonb,
  new_values jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_audit_logs_created_at on public.audit_logs (created_at desc);
create index idx_audit_logs_actor_id on public.audit_logs (actor_id, created_at desc);
create index idx_audit_logs_entity on public.audit_logs (entity_type, entity_id);

create trigger trg_audit_logs_immutable
before update or delete on public.audit_logs
for each row execute function public.prevent_immutable_record_mutation();
