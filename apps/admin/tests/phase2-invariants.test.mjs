import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("Phase 2 migration defines activities, weekly programs, Africa/Algiers timezone, and initial seed", () => {
  const sql = readRepoFile(
    "supabase/migrations/20261228000006_phase2_in_person_activities_and_weekly_program.sql",
  );
  assert.ok(sql.includes("create type public.activity_publication_status"));
  assert.ok(sql.includes("create type public.activity_registration_status"));
  assert.ok(sql.includes("create table public.activities"));
  assert.ok(sql.includes("create table public.weekly_programs"));
  assert.ok(sql.includes("create table public.weekly_program_sessions"));
  assert.ok(sql.includes("Africa/Algiers"));
  assert.ok(sql.includes("مجلس التزكية"));
  assert.ok(sql.includes("مجلس التفسير"));
  assert.ok(sql.includes("حلقة تحفيظ الفجر"));
  assert.ok(sql.includes("مجلس السيرة"));
  assert.ok(sql.includes("الحلقة النقاشية"));
  assert.ok(sql.includes("ساعات عمل المكتبة"));
});

test("Phase 2 RLS migration forces RLS, hides drafts from participants, and audits all admin mutations", () => {
  const sql = readRepoFile(
    "supabase/migrations/20261228000007_phase2_rls_rpcs_and_audit.sql",
  );
  for (const table of ["activities", "weekly_programs", "weekly_program_sessions"]) {
    assert.ok(sql.includes(`alter table public.${table} enable row level security;`));
    assert.ok(sql.includes(`alter table public.${table} force row level security;`));
  }
  assert.ok(sql.includes("publication_status = 'published'"));
  assert.ok(sql.includes("is_archived = false"));
  assert.ok(sql.includes("public.can_manage_activity"));
  assert.ok(sql.includes("public.can_manage_weekly_program"));
  assert.ok(sql.includes("create or replace function public.create_activity"));
  assert.ok(sql.includes("create or replace function public.set_activity_publication_status"));
  assert.ok(sql.includes("create or replace function public.set_activity_registration_status"));
  assert.ok(sql.includes("create or replace function public.create_weekly_program_session"));
  assert.ok(sql.includes("create or replace function public.reorder_weekly_program_sessions"));
  assert.ok(sql.includes("insert into public.audit_logs"));
});

test("Phase 2 storage migration creates private activity-media bucket with MIME and size validation", () => {
  const sql = readRepoFile(
    "supabase/migrations/20261228000008_phase2_activity_media_storage.sql",
  );
  assert.ok(sql.includes("'activity-media'"));
  assert.ok(sql.includes("5242880"));
  assert.ok(sql.includes("array['image/jpeg', 'image/png', 'image/webp']"));
  assert.ok(sql.includes("public.can_manage_activity"));
});

test("Mobile InPersonHomeScreen uses real Riverpod/Supabase providers and does not hardcode weekly schedule", () => {
  const screen = readRepoFile(
    "apps/mobile/lib/features/home/presentation/in_person_home_screen.dart",
  );
  assert.ok(screen.includes("inPersonActivitiesProvider"));
  assert.ok(screen.includes("inPersonWeeklyProgramProvider"));
  assert.ok(screen.includes("loading:"));
  assert.ok(screen.includes("error:"));
  assert.ok(screen.includes("buckets.isEmpty"));
  // Ensure weekly schedule is NOT hardcoded into Flutter screen
  assert.ok(!screen.includes("مجلس التزكية"));
  assert.ok(!screen.includes("مجلس التفسير"));
  assert.ok(!screen.includes("الحلقة النقاشية"));
});

test("Admin UI provides independent publication/registration controls and weekly program management", () => {
  const actPage = readRepoFile("apps/admin/src/app/(dashboard)/activities/page.tsx");
  const actControls = readRepoFile(
    "apps/admin/src/components/activities/activity-controls.tsx",
  );
  assert.ok(actPage.includes("ActivityStatusControls"));
  assert.ok(actPage.includes("EditActivityForm"));
  assert.ok(actControls.includes("setActivityPublicationStatusAction"));
  assert.ok(actControls.includes("setActivityRegistrationStatusAction"));
  assert.ok(actControls.includes("updateActivityAction"));

  const wpPage = readRepoFile("apps/admin/src/app/(dashboard)/weekly-program/page.tsx");
  const wpControls = readRepoFile(
    "apps/admin/src/components/weekly-program/session-controls.tsx",
  );
  assert.ok(wpPage.includes("WeeklySessionQuickControls"));
  assert.ok(wpPage.includes("EditWeeklySessionForm"));
  assert.ok(wpControls.includes("toggleWeeklySessionActiveAction"));
  assert.ok(wpControls.includes("reorderWeeklySessionsAction"));
  assert.ok(wpControls.includes("updateWeeklySessionAction"));
  // Ensure weekly schedule is NOT hardcoded into Next.js page
  assert.ok(!wpPage.includes("مجلس التزكية"));
});
