import { describe, it, expect } from "vitest";
import { evaluateDashboardAccess } from "@/lib/domain/auth";
import {
  normalizePhoneToE164,
  evaluateOtpResend,
  evaluateOtpVerificationAttempt,
  OTP_POLICY,
} from "@/lib/domain/phone";

describe("Authentication & Account Lifecycle (Phone-Only SMS OTP)", () => {
  it("normalizes valid international phone numbers to strict E.164", () => {
    expect(normalizePhoneToE164("+966 50 123 4567")).toBe("+966501234567");
    expect(normalizePhoneToE164("00966501234567")).toBe("+966501234567");
    expect(normalizePhoneToE164("+٩٦٦٥٠١٢٣٤٥٦٧")).toBe("+966501234567");
  });

  it("rejects emails and invalid phone numbers", () => {
    expect(normalizePhoneToE164("user@example.com")).toBeNull();
    expect(normalizePhoneToE164("050123")).toBeNull();
    expect(normalizePhoneToE164("+0123456789")).toBeNull();
    expect(normalizePhoneToE164("")).toBeNull();
  });

  it("enforces OTP resend cooldown and hourly send cap", () => {
    const now = 1_700_000_000_000;
    const withinCooldown = evaluateOtpResend(
      {
        phoneE164: "+966501234567",
        sentAtMs: now - 20_000,
        expiresAtMs: now + 280_000,
        attemptsUsed: 0,
        sendsInWindow: 1,
      },
      now,
    );
    expect(withinCooldown.allowed).toBe(false);
    if (!withinCooldown.allowed) {
      expect(withinCooldown.code).toBe("OTP_RESEND_COOLDOWN");
      expect(withinCooldown.retryAfterSeconds).toBe(40);
    }

    const afterCooldown = evaluateOtpResend(
      {
        phoneE164: "+966501234567",
        sentAtMs: now - (OTP_POLICY.RESEND_COOLDOWN_SECONDS + 5) * 1000,
        expiresAtMs: now + 200_000,
        attemptsUsed: 0,
        sendsInWindow: 2,
      },
      now,
    );
    expect(afterCooldown.allowed).toBe(true);

    const capped = evaluateOtpResend(
      {
        phoneE164: "+966501234567",
        sentAtMs: now - 120_000,
        expiresAtMs: now + 180_000,
        attemptsUsed: 0,
        sendsInWindow: OTP_POLICY.MAX_SENDS_PER_HOUR,
      },
      now,
    );
    expect(capped.allowed).toBe(false);
    if (!capped.allowed) {
      expect(capped.code).toBe("OTP_SEND_LIMIT_REACHED");
    }
  });

  it("enforces OTP expiration and maximum verification attempts", () => {
    const now = 1_700_000_000_000;
    const expired = evaluateOtpVerificationAttempt(
      {
        phoneE164: "+966501234567",
        sentAtMs: now - 400_000,
        expiresAtMs: now - 1_000,
        attemptsUsed: 1,
        sendsInWindow: 1,
      },
      now,
    );
    expect(expired.allowed).toBe(false);
    if (!expired.allowed) {
      expect(expired.code).toBe("OTP_EXPIRED");
    }

    const tooManyAttempts = evaluateOtpVerificationAttempt(
      {
        phoneE164: "+966501234567",
        sentAtMs: now - 30_000,
        expiresAtMs: now + 270_000,
        attemptsUsed: OTP_POLICY.MAX_VERIFICATION_ATTEMPTS,
        sendsInWindow: 1,
      },
      now,
    );
    expect(tooManyAttempts.allowed).toBe(false);
    if (!tooManyAttempts.allowed) {
      expect(tooManyAttempts.code).toBe("OTP_MAX_ATTEMPTS_EXCEEDED");
    }
  });

  it("blocks pending, rejected, suspended, and deactivated accounts from dashboard", () => {
    for (const status of ["pending", "rejected", "suspended", "deactivated"] as const) {
      const res = evaluateDashboardAccess({ account_status: status, role: "super_admin" });
      expect(res.allowed).toBe(false);
      if (!res.allowed) {
        expect(res.redirectTo).toBe("/pending-approval");
      }
    }
  });

  it("blocks active participants from admin dashboard and allows active staff", () => {
    const participant = evaluateDashboardAccess({
      account_status: "active",
      role: "participant",
    });
    expect(participant.allowed).toBe(false);
    if (!participant.allowed) {
      expect(participant.redirectTo).toBe("/unauthorized");
    }

    for (const role of ["teacher", "supervisor", "department_manager", "super_admin"] as const) {
      const staff = evaluateDashboardAccess({ account_status: "active", role });
      expect(staff.allowed).toBe(true);
    }
  });
});
