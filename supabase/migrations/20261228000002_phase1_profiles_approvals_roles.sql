-- Phase 1 Migration 2: User Profiles (Phone-Only E.164), Approval History, and Privilege Escalation Guards

-- Normalize phone numbers into strict E.164 format (+[1-9][0-9]{7,14})
create or replace function public.normalize_e164_phone(p_raw text)
returns text
language plpgsql
immutable
as $$
declare
  v_cleaned text;
begin
  if p_raw is null then
    return null;
  end if;

  -- Strip whitespace, dashes, parentheses
  v_cleaned := regexp_replace(trim(p_raw), '[\s\-\(\)]+', '', 'g');

  -- Convert leading 00 international prefix to +
  if v_cleaned like '00%' then
    v_cleaned := '+' || substring(v_cleaned from 3);
  elsif left(v_cleaned, 1) <> '+' then
    v_cleaned := '+' || v_cleaned;
  end if;

  if v_cleaned !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Invalid E.164 phone number format.' using errcode = '22023';
  end if;

  return v_cleaned;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  phone text not null unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verified_at timestamptz,
  avatar_url text,
  role public.app_role not null default 'participant',
  account_status public.account_status not null default 'pending',
  preferred_department_id uuid references public.departments(id) on delete set null,
  rejection_reason text,
  status_changed_at timestamptz,
  status_changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_profiles_account_status on public.profiles (account_status);
create index idx_profiles_role on public.profiles (role);
create index idx_profiles_preferred_department on public.profiles (preferred_department_id);

-- Link app_settings.updated_by to profiles now that profiles exists
alter table public.app_settings
  add constraint fk_app_settings_updated_by
  foreign key (updated_by) references public.profiles(id) on delete set null;

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Automatically provision a pending participant profile on auth.users insert.
-- IMPORTANT:
-- 1. Phone number (E.164) is mandatory and unique per account.
-- 2. Phone SMS OTP verification NEVER activates an account automatically.
-- 3. Client metadata can NEVER set role or account_status.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_phone text;
  v_dept_id uuid;
begin
  v_phone := public.normalize_e164_phone(
    coalesce(nullif(trim(new.phone), ''), nullif(trim(new.raw_user_meta_data ->> 'phone'), ''))
  );

  if v_phone is null then
    raise exception 'Phone number is required for registration.' using errcode = '22023';
  end if;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    'مستخدم جديد'
  );

  begin
    if nullif(trim(new.raw_user_meta_data ->> 'preferred_department_id'), '') is not null then
      v_dept_id := (new.raw_user_meta_data ->> 'preferred_department_id')::uuid;
      if not exists (select 1 from public.departments where id = v_dept_id and is_active = true) then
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
    'participant',
    'pending',
    v_dept_id
  );

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Sync phone verification timestamp from auth.users WITHOUT ever changing account_status
create or replace function public.sync_phone_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.phone_confirmed_at is distinct from old.phone_confirmed_at then
    perform set_config('app.bypass_profile_guard', 'on', true);
    update public.profiles
    set phone_verified_at = new.phone_confirmed_at
    where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_phone_verified
after update of phone_confirmed_at on auth.users
for each row execute function public.sync_phone_verification();

-- Guard against direct updates to privileged columns (role, account_status, phone, phone_verified_at, etc.)
-- Only trusted SECURITY DEFINER RPCs may set app.bypass_profile_guard = 'on' within their transaction.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
as $$
begin
  if current_setting('app.bypass_profile_guard', true) = 'on' then
    return new;
  end if;

  -- Allow postgres superuser / migration scripts when no JWT user is active
  if auth.uid() is null and current_user in ('postgres', 'supabase_admin') then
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

create trigger trg_profiles_prevent_escalation
before update on public.profiles
for each row execute function public.prevent_profile_privilege_escalation();

-- Account approval decision history (append-only)
create table public.account_approval_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  previous_status public.account_status not null,
  new_status public.account_status not null,
  decision public.approval_decision not null,
  reason text,
  decided_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  constraint chk_no_self_approval check (user_id <> decided_by)
);

create index idx_approval_history_user_id on public.account_approval_history (user_id, created_at desc);
create index idx_approval_history_decided_by on public.account_approval_history (decided_by);

-- Prevent modification or deletion of approval history
create or replace function public.prevent_immutable_record_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Table % is append-only; % operations are forbidden.', tg_table_name, tg_op
    using errcode = '42501';
end;
$$;

create trigger trg_approval_history_immutable
before update or delete on public.account_approval_history
for each row execute function public.prevent_immutable_record_mutation();
