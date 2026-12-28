# تصميم قاعدة البيانات — المرحلة الأولى (Database Design)

## 1. مبادئ التصميم
- **PostgreSQL** كقاعدة بيانات علائقية مركزية عبر Supabase.
- **تفعيل Row Level Security (RLS)** إجبارياً على جميع الجداول في مخطط `public`.
- **عدم الاعتماد على الواجهة**: حماية الأعمدة الحساسة (مثل `role` و `account_status`) عبر مشغلات قاعدة البيانات (`BEFORE UPDATE` triggers) وسياسات RLS لمنع أي تصعيد صلاحيات ذاتي.
- **سجل تاريخي غير قابل للتعديل**: جميع قرارات الاعتماد والتغييرات الإدارية تُوثّق في جداول تاريخية و `audit_logs`.

## 2. الأنواع التعدادية (Enums)
| النوع | القيم |
|---|---|
| `public.account_status` | `pending`, `active`, `rejected`, `suspended`, `deactivated` |
| `public.app_role` | `participant`, `teacher`, `supervisor`, `department_manager`, `super_admin` |
| `public.department_code` | `in_person`, `online_quran` |
| `public.assignment_status` | `active`, `ended`, `suspended` |
| `public.assignment_target_type` | `department`, `activity`, `online_class`, `course`, `camp`, `sird_season` |
| `public.approval_decision` | `approved`, `rejected`, `suspended`, `reactivated`, `deactivated` |

## 3. جداول المرحلة الأولى

### `public.departments`
يمثل الأقسام الرئيسية في المنصة (الجانب الحضوري `in_person`، مقرأة آل أسماء `online_quran`).
- `id` (uuid, PK)
- `code` (`department_code`, unique)
- `name_ar` (text, not null)
- `description_ar` (text)
- `is_active` (boolean, default true)
- `created_at`, `updated_at`

### `public.profiles`
الملف الشخصي المرتبط بـ `auth.users(id)` بعلاقة 1:1 (المصادقة برقم الجوال فقط عبر SMS OTP).
- `id` (uuid, PK, FK → `auth.users.id` ON DELETE CASCADE)
- `full_name` (text, not null)
- `phone` (text, not null, unique — صيغة دولية موحّدة E.164 مثل `+9665XXXXXXXX`، رقم واحد لكل حساب فقط)
- `phone_verified_at` (timestamptz — يُحدَّث تلقائياً عند نجاح التحقق برمز SMS OTP دون تغيير حالة الحساب)
- `avatar_url` (text)
- `role` (`app_role`, not null, default `'participant'`)
- `account_status` (`account_status`, not null, default `'pending'`)
- `preferred_department_id` (uuid, nullable, FK → `departments.id`)
- `rejection_reason` (text)
- `status_changed_at` (timestamptz)
- `status_changed_by` (uuid, FK → `profiles.id`)
- `created_at`, `updated_at`

> **حماية إلزامية**: التسجيل والدخول عبر رقم الجوال ورمز التحقق SMS OTP فقط (لا يُطلب بريد إلكتروني ولا يُسمح بالتسجيل بالبريد). عند إنشاء مستخدم جديد عبر `auth.users`، ينشئ المشغّل `handle_new_user()` صفاً في `profiles` بدور `participant` وحالة `pending` دائماً، ولا يفعّل التحقق من رقم الجوال الحساب تلقائياً أبداً.

### `public.account_approval_history`
تاريخ قرارات اعتماد أو رفض أو تعليق الحسابات (Append-only).
- `id` (uuid, PK)
- `user_id` (uuid, not null, FK → `profiles.id`)
- `previous_status` (`account_status`, not null)
- `new_status` (`account_status`, not null)
- `decision` (`approval_decision`, not null)
- `reason` (text)
- `decided_by` (uuid, not null, FK → `profiles.id`)
- `created_at` (timestamptz)

### `public.staff_assignments`
تعيينات المعلمين والمشرفين ومديري الأقسام (يدعم عدة تعيينات متزامنة للحساب الواحد).
- `id` (uuid, PK)
- `user_id` (uuid, not null, FK → `profiles.id`)
- `department_id` (uuid, not null, FK → `departments.id`)
- `target_type` (`assignment_target_type`, not null)
- `target_id` (uuid, nullable — معرّف الحلقة أو النشاط أو المعسكر عند التخصيص)
- `granted_permissions` (text[], not null, default `'{}'`)
- `starts_at` (date, not null, default current_date)
- `ends_at` (date, nullable)
- `status` (`assignment_status`, not null, default `'active'`)
- `notes` (text)
- `assigned_by` (uuid, FK → `profiles.id`)
- `created_at`, `updated_at`

> **قاعدة الأعمال**: إنهاء تعيين واحد (`status = 'ended'`) لا يؤثر على تعيينات المعلم الأخرى ولا على حسابه.

### `public.audit_logs`
سجل تدقيق أمني غير قابل للتعديل أو الحذف من المستخدمين العاديين (Append-only).
- `id` (uuid, PK)
- `actor_id` (uuid, FK → `profiles.id`)
- `action` (text, not null) — مثل `account.approved`, `role.changed`, `assignment.created`
- `entity_type` (text, not null)
- `entity_id` (uuid)
- `old_values` (jsonb)
- `new_values` (jsonb)
- `metadata` (jsonb)
- `created_at` (timestamptz, not null, default now())

### `public.app_settings`
إعدادات المنصة القابلة للتهيئة (مثل تحديد الجهات المخوّلة باعتماد الحسابات).
- `key` (text, PK)
- `value` (jsonb, not null)
- `description_ar` (text)
- `updated_by` (uuid, FK → `profiles.id`)
- `updated_at` (timestamptz)

## 4. الدوال المحمية — المرحلة الأولى (RPCs)
- `public.review_user_account(p_target_user_id, p_decision, p_reason)`: تتحقق من أن المنفذ مفعل ومخول وفق إعداد `account_approval_allowed_roles`، وتمنع الاعتماد الذاتي (`p_target_user_id <> auth.uid()`)، وتحدث الحالة وتسجل في `account_approval_history` و `audit_logs`.
- `public.change_user_role(p_target_user_id, p_new_role, p_reason)`: محصورة في `super_admin`، تمنع تعديل الدور الذاتي، وتسجل في `audit_logs`.
- `public.create_staff_assignment(...)` و `public.end_staff_assignment(...)`: لإنشاء أو إنهاء تعيين مع التحقق من الصلاحيات وتسجيل الحدث في `audit_logs`.

## 5. جداول المرحلة الثانية — الجانب الحضوري (Phase 2)

### الأنواع التعدادية الجديدة
- `public.activity_publication_status`: `draft`, `published`, `archived`
- `public.activity_registration_status`: `open`, `closed`, `not_applicable`

### `public.activities`
الأنشطة والإعلانات مع فصل تام بين حالة النشر وحالة التسجيل ودعم الأنشطة المستقبلية دون تاريخ مؤكد (`starts_at IS NULL`).
- `id` (uuid, PK), `department_id` (FK → `departments.id`), `title`, `description`, `image_path` (مرجع في حاوية `activity-media`), `starts_at`, `ends_at`, `location`
- `publication_status` (`draft` | `published` | `archived`), `registration_status` (`open` | `closed` | `not_applicable`), `registration_capacity` (optional positive int), `is_archived` (boolean متزامن مع `publication_status = 'archived'` عبر قيد `CHECK`)
- `created_by`, `created_at`, `updated_at`
- **RLS**: المشارك المفعل يرى فقط الأنشطة ذات `publication_status = 'published'` و `is_archived = false`. المسودات والأرشيف محصورة بالمشرفين والمديرين المخوّلين في نطاق القسم.

### `public.weekly_programs` و `public.weekly_program_sessions`
برنامج أسبوعي مرن وقابل للتعديل بالكامل من لوحة التحكم دون أي قيم ثابتة في الشيفرة، مع منطقة زمنية صريحة قابلة للتهيئة (الافتراضي: `Africa/Algiers`).
- `weekly_programs`: `id`, `department_id`, `title`, `description`, `timezone` (افتراضياً `Africa/Algiers`), `is_active`, `created_by`, `created_at`, `updated_at`.
- `weekly_program_sessions`: `id`, `program_id`, `department_id`, `title`, `description`, `day_of_week` (`0..6`), `start_time`, `end_time`, `time_label_ar`, `location`, `is_active`, `display_order`, `created_at`, `updated_at`.

### دوال RPC الموثّقة للمرحلة الثانية
- `create_activity`, `update_activity`, `set_activity_publication_status`, `set_activity_registration_status`
- `create_weekly_program_session`, `update_weekly_program_session`, `set_weekly_session_active`, `reorder_weekly_program_sessions`
- جميعها تتحقق من صلاحية القسم/التعيين (`can_manage_activity` / `can_manage_weekly_program`) وتوثّق التغييرات تلقائياً في `public.audit_logs`.

### التخزين السحابي للمرحلة الثانية (`activity-media`)
- حاوية خاصة (`public = false`) بحد أقصى `5 MiB` وللصور فقط (`image/jpeg`, `image/png`, `image/webp`).
- مسار الكائنات المعتمد للأنشطة: `{department_id}/{activity_id}/{filename}` (مع الإبقاء على دعم `{department_id}/{filename}` للصور المرفوعة قبل إنشاء النشاط).
- تتحقق الدالة المحمية `public.can_manage_activity_media_path(name)` من تطابق القسم مع النشاط في `public.activities` وتسمح للمشرف العام ومدير القسم والمشرف المعيّن على نشاط محدد بإدارة صور نطاقه فقط.
- القراءة متاحة للمستخدمين المفعلين للصور المرتبطة بأنشطة منشورة فقط عبر روابط موقّعة.

### الترحيل التصحيحي للأمن (`000009_phase2_security_hardening.sql`)
- سحب صلاحية `UPDATE` الشاملة على `public.profiles` ومنحها على مستوى الأعمدة الآمنة فقط (`full_name`, `avatar_url`, `preferred_department_id`)، وإزالة الاعتماد على `app.bypass_profile_guard`.
- ضبط `SET search_path = ''` مع التأهيل الكامل للمخططات على الدوال والمشغلات، وتقييد صلاحيات `EXECUTE` للدوال المساعدة والمشغلات.
