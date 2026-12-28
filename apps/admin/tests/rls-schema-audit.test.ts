import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../../..");

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

describe("Phase 1 Database, Auth & Security Static Invariants", () => {
  it("enforces Phone-Only SMS OTP in supabase/config.toml (email signup disabled)", () => {
    const config = readRepoFile("supabase/config.toml");
    expect(config).toMatch(/\[auth\.email\][\s\S]*enable_signup\s*=\s*false/);
    expect(config).toMatch(/\[auth\.sms\][\s\S]*enable_signup\s*=\s*true/);
    expect(config).toMatch(/enable_confirmations\s*=\s*true/);
    expect(config).toMatch(/max_frequency\s*=\s*"60s"/);
  });

  it("enforces unique E.164 phone and no email requirement in profiles migration", () => {
    const sql = readRepoFile(
      "supabase/migrations/20261228000002_phase1_profiles_approvals_roles.sql",
    );
    expect(sql).toContain("phone text not null unique");
    expect(sql).toContain("normalize_e164_phone");
    expect(sql).toContain("prevent_profile_privilege_escalation");
    expect(sql).toContain("chk_no_self_approval check (user_id <> decided_by)");
    expect(sql).not.toMatch(/^\s*email\s+text/m);
  });

  it("enables and forces RLS on all Phase 1 tables", () => {
    const sql = readRepoFile(
      "supabase/migrations/20261228000004_phase1_rls_and_security_functions.sql",
    );
    const tables = [
      "departments",
      "app_settings",
      "profiles",
      "account_approval_history",
      "staff_assignments",
      "audit_logs",
    ];
    for (const table of tables) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
      expect(sql).toContain(`alter table public.${table} force row level security;`);
    }
  });

  it("never exposes SUPABASE_SERVICE_ROLE_KEY in client apps", () => {
    const adminEnv = readRepoFile("apps/admin/.env.example");
    const mobileEnv = readRepoFile("apps/mobile/.env.example");
    expect(adminEnv).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY");
    expect(mobileEnv).not.toContain("SUPABASE_SERVICE_ROLE_KEY=");
  });
});
