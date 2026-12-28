-- Phase 1 Migration 1: Core Enums, Utility Triggers, Departments, and App Settings
-- Platform: مصلى الأسماء (Musalla Al-Asma)

create extension if not exists pgcrypto with schema extensions;

-- 1. Core domain enums
create type public.account_status as enum (
  'pending',
  'active',
  'rejected',
  'suspended',
  'deactivated'
);

create type public.app_role as enum (
  'participant',
  'teacher',
  'supervisor',
  'department_manager',
  'super_admin'
);

create type public.department_code as enum (
  'in_person',
  'online_quran'
);

create type public.assignment_status as enum (
  'active',
  'ended',
  'suspended'
);

create type public.assignment_target_type as enum (
  'department',
  'activity',
  'online_class',
  'course',
  'camp',
  'sird_season'
);

create type public.approval_decision as enum (
  'approved',
  'rejected',
  'suspended',
  'reactivated',
  'deactivated'
);

-- 2. Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 3. Departments table (الجانب الحضوري + مقرأة آل أسماء)
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  code public.department_code not null unique,
  name_ar text not null check (char_length(trim(name_ar)) >= 2),
  description_ar text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_departments_updated_at
before update on public.departments
for each row execute function public.set_updated_at();

insert into public.departments (code, name_ar, description_ar)
values
  (
    'in_person',
    'الجانب الحضوري',
    'الأنشطة الحضورية، البرنامج الأسبوعي، نظام السرد والمراجعة، اليوم القرآني، والمكتبة.'
  ),
  (
    'online_quran',
    'مقرأة آل أسماء',
    'حلقات التحفيظ والتجويد وتصحيح التلاوة والدورات والمعسكرات القرآنية عن بُعد.'
  )
on conflict (code) do nothing;

-- 4. Application settings table (configurable platform rules)
create table public.app_settings (
  key text primary key check (key ~ '^[a-z0-9_]+$'),
  value jsonb not null,
  description_ar text,
  updated_by uuid,
  updated_at timestamptz not null default timezone('utc', now())
);

-- Safe default until the platform owner explicitly configures approval authority (see docs/OPEN_DECISIONS.md OD-001)
insert into public.app_settings (key, value, description_ar)
values
  (
    'account_approval_allowed_roles',
    '["super_admin"]'::jsonb,
    'الأدوار المخوّلة بمراجعة واعتماد حسابات المستخدمين الجدد. يُضبط من قبل مالك المنصة.'
  ),
  (
    'platform_identity',
    '{"app_name_ar":"مصلى الأسماء","online_section_name_ar":"مقرأة آل أسماء","default_locale":"ar"}'::jsonb,
    'إعدادات الهوية الأساسية واللغة الافتراضية للمنصة.'
  )
on conflict (key) do nothing;
