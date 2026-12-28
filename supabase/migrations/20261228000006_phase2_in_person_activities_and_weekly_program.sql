-- Phase 2 Migration 6: In-Person Activities, Announcements, and Configurable Weekly Program
-- Platform: مصلى الأسماء (Musalla Al-Asma)

-- 1. Phase 2 Enums
create type public.activity_publication_status as enum (
  'draft',
  'published',
  'archived'
);

create type public.activity_registration_status as enum (
  'open',
  'closed',
  'not_applicable'
);

-- 2. Application timezone setting (configurable, defaults to Africa/Algiers)
insert into public.app_settings (key, value, description_ar)
values (
  'application_timezone',
  '"Africa/Algiers"'::jsonb,
  'المنطقة الزمنية الافتراضية لعرض البرامج والأنشطة في المنصة.'
)
on conflict (key) do nothing;

-- 3. Activities and announcements table
-- Publication status and registration status are strictly independent.
-- Future activities may be published with starts_at = NULL (date not yet confirmed).
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  title text not null check (char_length(trim(title)) >= 3 and char_length(title) <= 200),
  description text not null default '',
  image_path text,
  starts_at timestamptz,
  ends_at timestamptz,
  location text,
  publication_status public.activity_publication_status not null default 'draft',
  registration_status public.activity_registration_status not null default 'not_applicable',
  registration_capacity integer check (registration_capacity is null or registration_capacity > 0),
  is_archived boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_activities_date_order check (
    ends_at is null or starts_at is null or ends_at >= starts_at
  ),
  constraint chk_activities_archive_sync check (
    (publication_status = 'archived' and is_archived = true)
    or (publication_status <> 'archived' and is_archived = false)
  )
);

create index idx_activities_dept_pub on public.activities (department_id, publication_status);
create index idx_activities_pub_starts on public.activities (publication_status, starts_at asc nulls last);
create index idx_activities_reg_status on public.activities (registration_status);
create index idx_activities_created_at on public.activities (created_at desc);

create trigger trg_activities_updated_at
before update on public.activities
for each row execute function public.set_updated_at();

-- 4. Weekly programs table (configurable per department)
create table public.weekly_programs (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  title text not null check (char_length(trim(title)) >= 2 and char_length(title) <= 160),
  description text,
  timezone text not null default 'Africa/Algiers' check (char_length(trim(timezone)) >= 3),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_weekly_programs_department on public.weekly_programs (department_id, is_active);

create trigger trg_weekly_programs_updated_at
before update on public.weekly_programs
for each row execute function public.set_updated_at();

-- 5. Weekly program sessions table
-- day_of_week: 0 = Sunday, 1 = Monday, 2 = Tuesday, 3 = Wednesday, 4 = Thursday, 5 = Friday, 6 = Saturday
create table public.weekly_program_sessions (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.weekly_programs(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete restrict,
  title text not null check (char_length(trim(title)) >= 2 and char_length(title) <= 160),
  description text,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time,
  end_time time,
  time_label_ar text,
  location text,
  is_active boolean not null default true,
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_weekly_session_time_order check (
    end_time is null or start_time is null or end_time > start_time
  ),
  constraint chk_weekly_session_time_present check (
    start_time is not null or nullif(trim(coalesce(time_label_ar, '')), '') is not null
  )
);

create index idx_weekly_sessions_program_order
  on public.weekly_program_sessions (program_id, day_of_week, display_order);
create index idx_weekly_sessions_dept_active
  on public.weekly_program_sessions (department_id, is_active);

create trigger trg_weekly_program_sessions_updated_at
before update on public.weekly_program_sessions
for each row execute function public.set_updated_at();

-- 6. Initial editable weekly program seed for the in_person department
do $$
declare
  v_in_person_id uuid;
  v_program_id uuid;
begin
  select id into v_in_person_id
  from public.departments
  where code = 'in_person';

  if v_in_person_id is null then
    return;
  end if;

  if not exists (
    select 1 from public.weekly_programs where department_id = v_in_person_id
  ) then
    insert into public.weekly_programs (department_id, title, description, timezone, is_active)
    values (
      v_in_person_id,
      'البرنامج الأسبوعي — مصلى الأسماء',
      'المجالس الأسبوعية وحلقات التحفيظ وساعات عمل المكتبة في الجانب الحضوري (قابلة للتعديل من لوحة الإدارة).',
      'Africa/Algiers',
      true
    )
    returning id into v_program_id;

    insert into public.weekly_program_sessions (
      program_id, department_id, title, description, day_of_week, start_time, end_time, time_label_ar, location, is_active, display_order
    ) values
      -- Sunday (0)
      (v_program_id, v_in_person_id, 'ساعات عمل المكتبة', 'المطالعة والاستفادة من المكتبة (من الأحد إلى الأربعاء).', 0, null, '20:15', 'بعد العشاء حتى 20:15', 'مكتبة المصلى', true, 1),
      (v_program_id, v_in_person_id, 'مجلس التزكية', 'مجلس أسبوعي في التزكية وتهذيب النفس.', 0, '20:15', null, '20:15', 'مصلى الأسماء', true, 2),
      -- Monday (1)
      (v_program_id, v_in_person_id, 'ساعات عمل المكتبة', 'المطالعة والاستفادة من المكتبة (من الأحد إلى الأربعاء).', 1, null, '20:15', 'بعد العشاء حتى 20:15', 'مكتبة المصلى', true, 1),
      (v_program_id, v_in_person_id, 'مجلس التفسير', 'مجلس أسبوعي في تدبر وتفسير القرآن الكريم.', 1, '20:15', null, '20:15', 'مصلى الأسماء', true, 2),
      -- Tuesday (2)
      (v_program_id, v_in_person_id, 'حلقة تحفيظ الفجر', 'حلقة تحفيظ القرآن الكريم صباح يوم الثلاثاء.', 2, null, null, 'بعد الفجر', 'مصلى الأسماء', true, 1),
      (v_program_id, v_in_person_id, 'ساعات عمل المكتبة', 'المطالعة والاستفادة من المكتبة (من الأحد إلى الأربعاء).', 2, null, '20:15', 'بعد العشاء حتى 20:15', 'مكتبة المصلى', true, 2),
      (v_program_id, v_in_person_id, 'حلقات التحفيظ', 'حلقات التحفيظ والمراجعة المسائية.', 2, '20:00', null, '20:00', 'مصلى الأسماء', true, 3),
      -- Wednesday (3)
      (v_program_id, v_in_person_id, 'ساعات عمل المكتبة', 'المطالعة والاستفادة من المكتبة (من الأحد إلى الأربعاء).', 3, null, '20:15', 'بعد العشاء حتى 20:15', 'مكتبة المصلى', true, 1),
      (v_program_id, v_in_person_id, 'مجلس السيرة', 'مجلس أسبوعي في السيرة النبوية.', 3, '20:15', null, '20:15', 'مصلى الأسماء', true, 2),
      -- Thursday (4)
      (v_program_id, v_in_person_id, 'الحلقة النقاشية', 'حلقة حوارية ونقاشية أسبوعية.', 4, '20:15', null, '20:15', 'مصلى الأسماء', true, 1);
  end if;
end;
$$;
