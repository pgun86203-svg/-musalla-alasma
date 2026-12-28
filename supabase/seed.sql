-- Development-only seed file for local Supabase (`supabase db reset`).
-- Isolated from production data. Does NOT create hardcoded production credentials.

-- Ensure core departments exist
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

-- NOTE: To bootstrap the first super_admin in a fresh environment,
-- register a user via Phone + SMS OTP in Supabase Auth and run the following one-time SQL as postgres/service_role:
--
--   select set_config('app.bypass_profile_guard', 'on', true);
--   update public.profiles
--   set role = 'super_admin', account_status = 'active', status_changed_at = timezone('utc', now())
--   where phone = '+966500000000';
