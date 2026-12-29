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

test("Migration 000009 enforces column-level UPDATE on profiles and removes GUC bypass", () => {
  const sql = readRepoFile(
    "supabase/migrations/20261228000009_phase2_security_hardening.sql",
  );
  assert.ok(sql.includes("revoke update on public.profiles from public, anon, authenticated;"));
  assert.ok(
    sql.includes(
      "grant update (full_name, avatar_url, preferred_department_id) on public.profiles to authenticated;",
    ),
  );
  assert.ok(!sql.includes("current_setting('app.bypass_profile_guard'"));
  assert.ok(!sql.includes("set_config('app.bypass_profile_guard'"));
});

test("Migration 000009 locks SET search_path = '' and restricts helper EXECUTE grants", () => {
  const sql = readRepoFile(
    "supabase/migrations/20261228000009_phase2_security_hardening.sql",
  );
  assert.ok(sql.includes("set search_path = ''"));
  assert.ok(
    sql.includes("revoke all on function public.current_account_status() from public, anon, authenticated;"),
  );
  assert.ok(
    sql.includes("revoke all on function public.handle_new_user() from public, anon, authenticated;"),
  );
  assert.ok(
    sql.includes("revoke all on function public.can_manage_activity(uuid, uuid) from public, anon;"),
  );
  assert.ok(
    sql.includes("revoke all on function public.can_manage_weekly_program(uuid) from public, anon;"),
  );
});

test("Migration 000009 supports activity-scoped supervisor media paths with cross-dept check", () => {
  const sql = readRepoFile(
    "supabase/migrations/20261228000009_phase2_security_hardening.sql",
  );
  assert.ok(sql.includes("create or replace function public.can_manage_activity_media_path"));
  assert.ok(sql.includes("where a.id = v_activity_id"));
  assert.ok(sql.includes("and a.department_id = v_dept_id"));
  assert.ok(sql.includes("public.can_manage_activity(v_dept_id, v_activity_id)"));
});

test("Admin activity & weekly program edits preserve all fields and propagate RPC errors", () => {
  const actActions = readRepoFile("apps/admin/src/actions/activities.ts");
  assert.ok(actActions.includes("resolveActivityUpdateDates"));
  assert.ok(actActions.includes("mapRpcErrorToArabic"));
  assert.ok(actActions.includes("buildActivityMediaPath"));

  const actControls = readRepoFile(
    "apps/admin/src/components/activities/activity-controls.tsx",
  );
  assert.ok(actControls.includes('name="startsAt"'));
  assert.ok(actControls.includes('name="endsAt"'));
  assert.ok(actControls.includes('name="clearStartsAt"'));
  assert.ok(actControls.includes("StatusAlert"));

  const wpActions = readRepoFile("apps/admin/src/actions/weekly-program.ts");
  assert.ok(wpActions.includes("resolveWeeklySessionUpdatePayload"));
  assert.ok(wpActions.includes("mapRpcErrorToArabic"));

  const wpControls = readRepoFile(
    "apps/admin/src/components/weekly-program/session-controls.tsx",
  );
  assert.ok(wpControls.includes('name="endTime"'));
  assert.ok(wpControls.includes('name="description"'));
  assert.ok(wpControls.includes('name="location"'));
  assert.ok(wpControls.includes('name="displayOrder"'));
  assert.ok(wpControls.includes("StatusAlert"));
});

test("Flutter GoRouter implements auth & account-status redirect guard via AuthPolicy", () => {
  const router = readRepoFile("apps/mobile/lib/app/router.dart");
  assert.ok(router.includes("refreshListenable:"));
  assert.ok(router.includes("redirect:"));
  assert.ok(router.includes("AuthPolicy.resolveRedirect"));

  const policy = readRepoFile("apps/mobile/lib/features/auth/domain/auth_policy.dart");
  assert.ok(policy.includes("resolveRedirect"));
  assert.ok(policy.includes("if (isLoading)"));
  assert.ok(policy.includes("evaluateGate"));
});

test("Mobile app uses standalone material_ui, GlobalMaterialLocalizations.delegates, and Supabase publishableKey", () => {
  const pubspec = readRepoFile("apps/mobile/pubspec.yaml");
  assert.ok(pubspec.includes("material_ui:"));
  assert.ok(!pubspec.includes("cupertino_ui:"));

  const appDart = readRepoFile("apps/mobile/lib/app/app.dart");
  assert.ok(appDart.includes("package:material_ui/material_ui.dart"));
  assert.ok(appDart.includes("GlobalMaterialLocalizations.delegates"));
  assert.ok(appDart.includes("Locale('ar')"));
  assert.ok(!appDart.includes("package:flutter/material.dart"));
  assert.ok(!appDart.includes("flutter_localizations"));

  const mainDart = readRepoFile("apps/mobile/lib/main.dart");
  assert.ok(mainDart.includes("publishableKey:"));
  assert.ok(!mainDart.includes("anonKey:"));
});
