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

test("Supabase config disables email auth and enables SMS OTP with rate limits", () => {
  const config = readRepoFile("supabase/config.toml");
  assert.match(config, /\[auth\.email\][\s\S]*enable_signup\s*=\s*false/);
  assert.match(config, /\[auth\.sms\][\s\S]*enable_signup\s*=\s*true/);
  assert.match(config, /enable_confirmations\s*=\s*true/);
  assert.match(config, /max_frequency\s*=\s*"60s"/);
  assert.match(config, /sms_sent\s*=\s*5/);
  assert.match(config, /token_verifications\s*=\s*5/);
});

test("Profiles migration enforces unique E.164 phone, pending default, no email, and escalation guard", () => {
  const sql = readRepoFile(
    "supabase/migrations/20261228000002_phase1_profiles_approvals_roles.sql",
  );
  assert.ok(sql.includes("phone text not null unique"));
  assert.ok(sql.includes("normalize_e164_phone"));
  assert.ok(sql.includes("account_status public.account_status not null default 'pending'"));
  assert.ok(sql.includes("prevent_profile_privilege_escalation"));
  assert.ok(sql.includes("chk_no_self_approval check (user_id <> decided_by)"));
  assert.ok(!/^\s*email\s+text/m.test(sql), "profiles must not define an email column");
});

test("RLS migration enables and forces Row Level Security on every Phase 1 table", () => {
  const sql = readRepoFile(
    "supabase/migrations/20261228000004_phase1_rls_and_security_functions.sql",
  );
  for (const table of [
    "departments",
    "app_settings",
    "profiles",
    "account_approval_history",
    "staff_assignments",
    "audit_logs",
  ]) {
    assert.ok(sql.includes(`alter table public.${table} enable row level security;`));
    assert.ok(sql.includes(`alter table public.${table} force row level security;`));
  }
  assert.ok(sql.includes("v_actor_id = p_target_user_id"));
  assert.ok(sql.includes("public.can_approve_accounts()"));
});

test("Admin and Mobile auth screens are Phone-Only Arabic RTL with no email auth", () => {
  const adminLayout = readRepoFile("apps/admin/src/app/layout.tsx");
  assert.ok(adminLayout.includes('lang="ar"'));
  assert.ok(adminLayout.includes('dir="rtl"'));

  const adminLogin = readRepoFile("apps/admin/src/app/(auth)/login/page.tsx");
  const adminRegister = readRepoFile("apps/admin/src/app/(auth)/register/page.tsx");
  assert.ok(!adminLogin.includes('type="email"'));
  assert.ok(!adminRegister.includes('type="email"'));
  assert.ok(adminLogin.includes('type="tel"'));
  assert.ok(adminRegister.includes('type="tel"'));

  const mobileApp = readRepoFile("apps/mobile/lib/app/app.dart");
  assert.ok(mobileApp.includes("Locale('ar')"));

  const mobileLogin = readRepoFile(
    "apps/mobile/lib/features/auth/presentation/login_screen.dart",
  );
  const mobileRegister = readRepoFile(
    "apps/mobile/lib/features/auth/presentation/register_screen.dart",
  );
  assert.ok(!mobileLogin.includes("emailAddress"));
  assert.ok(!mobileRegister.includes("emailAddress"));
  assert.ok(mobileLogin.includes("TextInputType.phone"));
  assert.ok(mobileRegister.includes("TextInputType.phone"));
});

test("Client apps never define SUPABASE_SERVICE_ROLE_KEY variables", () => {
  const adminEnv = readRepoFile("apps/admin/.env.example");
  const mobileEnv = readRepoFile("apps/mobile/.env.example");
  assert.ok(!/^[^#\n]*SERVICE_ROLE/m.test(adminEnv));
  assert.ok(!/^[^#\n]*SERVICE_ROLE/m.test(mobileEnv));
});
