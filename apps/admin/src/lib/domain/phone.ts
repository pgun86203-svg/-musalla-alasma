/**
 * E.164 phone normalization and SMS OTP policy helpers.
 * All phone numbers are stored in strict E.164 international format: +[1-9][0-9]{7,14}
 */

export const E164_PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;
export const OTP_CODE_REGEX = /^[0-9]{6}$/;

export const OTP_POLICY = {
  /** OTP validity window in seconds (5 minutes) */
  EXPIRY_SECONDS: 300,
  /** Minimum cooldown between SMS OTP resend requests in seconds */
  RESEND_COOLDOWN_SECONDS: 60,
  /** Maximum consecutive failed verification attempts per OTP challenge */
  MAX_VERIFICATION_ATTEMPTS: 5,
  /** Maximum SMS OTP sends per hour per phone number */
  MAX_SENDS_PER_HOUR: 5,
} as const;

/**
 * Normalizes a user-entered mobile phone number to strict E.164 format.
 * Returns null if the number cannot be normalized into a valid E.164 phone number.
 */
export function normalizePhoneToE164(raw: string): string | null {
  if (!raw) return null;
  // Convert Arabic-Indic digits (٠-٩) and Extended Arabic-Indic digits (۰-۹) to ASCII digits
  const asciiDigits = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

  let cleaned = asciiDigits.replace(/[\s\-()]+/g, "").trim();

  if (cleaned.startsWith("00")) {
    cleaned = `+${cleaned.slice(2)}`;
  } else if (!cleaned.startsWith("+")) {
    cleaned = `+${cleaned}`;
  }

  if (!E164_PHONE_REGEX.test(cleaned)) {
    return null;
  }

  return cleaned;
}

export interface OtpChallengeState {
  phoneE164: string;
  sentAtMs: number;
  expiresAtMs: number;
  attemptsUsed: number;
  sendsInWindow: number;
}

export type OtpCheckResult =
  | { allowed: true }
  | { allowed: false; code: string; messageAr: string; retryAfterSeconds?: number };

export function evaluateOtpResend(
  state: OtpChallengeState,
  nowMs: number = Date.now(),
): OtpCheckResult {
  if (state.sendsInWindow >= OTP_POLICY.MAX_SENDS_PER_HOUR) {
    return {
      allowed: false,
      code: "OTP_SEND_LIMIT_REACHED",
      messageAr: "تم تجاوز الحد المسموح به لطلب رموز التحقق. يرجى المحاولة لاحقاً.",
    };
  }

  const elapsedSec = Math.floor((nowMs - state.sentAtMs) / 1000);
  if (elapsedSec < OTP_POLICY.RESEND_COOLDOWN_SECONDS) {
    const remaining = OTP_POLICY.RESEND_COOLDOWN_SECONDS - elapsedSec;
    return {
      allowed: false,
      code: "OTP_RESEND_COOLDOWN",
      messageAr: `يرجى الانتظار ${remaining} ثانية قبل إعادة إرسال رمز التحقق.`,
      retryAfterSeconds: remaining,
    };
  }

  return { allowed: true };
}

export function evaluateOtpVerificationAttempt(
  state: OtpChallengeState,
  nowMs: number = Date.now(),
): OtpCheckResult {
  if (nowMs > state.expiresAtMs) {
    return {
      allowed: false,
      code: "OTP_EXPIRED",
      messageAr: "انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد.",
    };
  }

  if (state.attemptsUsed >= OTP_POLICY.MAX_VERIFICATION_ATTEMPTS) {
    return {
      allowed: false,
      code: "OTP_MAX_ATTEMPTS_EXCEEDED",
      messageAr: "تم استنفاد الحد الأقصى لمحاولات التحقق. يرجى طلب رمز جديد.",
    };
  }

  return { allowed: true };
}
