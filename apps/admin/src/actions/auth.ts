"use server";

import { redirect } from "next/navigation";
import {
  sendLoginOtpSchema,
  sendRegisterOtpSchema,
  verifyPhoneOtpSchema,
} from "@/lib/domain/validation";
import { evaluateDashboardAccess } from "@/lib/domain/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface OtpActionState {
  step: "enter_phone" | "verify_otp";
  phone?: string;
  fullName?: string;
  error?: string;
  info?: string;
  sentAt?: number;
}

/**
 * Step 1 (Login): Send a real SMS OTP via Supabase Auth for an existing phone account.
 * Never creates a new user on the login screen (`shouldCreateUser: false`).
 */
export async function sendLoginOtpAction(
  _prevState: OtpActionState,
  formData: FormData,
): Promise<OtpActionState> {
  const parsed = sendLoginOtpSchema.safeParse({
    phone: formData.get("phone"),
  });

  if (!parsed.success) {
    return {
      step: "enter_phone",
      error: parsed.error.issues[0]?.message ?? "رقم الجوال غير صالح.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      step: "enter_phone",
      error: "لم يتم تهيئة اتصال Supabase ومزود SMS بعد. راجع ملف .env.local.",
    };
  }

  const { error } = await supabase.auth.signInWithOtp({
    phone: parsed.data.phone,
    options: {
      shouldCreateUser: false,
      channel: "sms",
    },
  });

  if (error) {
    return {
      step: "enter_phone",
      error:
        "تعذّر إرسال رمز التحقق. تأكد من صحة رقم الجوال المسجل أو انتظر قليلاً قبل إعادة المحاولة.",
    };
  }

  return {
    step: "verify_otp",
    phone: parsed.data.phone,
    sentAt: Date.now(),
    info: "تم إرسال رمز تحقق مكون من 6 أرقام عبر رسالة نصية (SMS) إلى جوالك.",
  };
}

/**
 * Step 1 (Registration): Send a real SMS OTP via Supabase Auth to create a pending account.
 * Phone verification NEVER activates the account automatically; it remains `pending`.
 */
export async function sendRegisterOtpAction(
  _prevState: OtpActionState,
  formData: FormData,
): Promise<OtpActionState> {
  const parsed = sendRegisterOtpSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    preferredDepartmentId: formData.get("preferredDepartmentId") || "",
  });

  if (!parsed.success) {
    return {
      step: "enter_phone",
      error: parsed.error.issues[0]?.message ?? "يرجى مراجعة البيانات المدخلة.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      step: "enter_phone",
      error: "لم يتم تهيئة اتصال Supabase ومزود SMS بعد. راجع ملف .env.local.",
    };
  }

  const { error } = await supabase.auth.signInWithOtp({
    phone: parsed.data.phone,
    options: {
      shouldCreateUser: true,
      channel: "sms",
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        preferred_department_id: parsed.data.preferredDepartmentId || null,
      },
    },
  });

  if (error) {
    return {
      step: "enter_phone",
      error:
        "تعذّر إرسال رمز التحقق. قد يكون الرقم مسجلاً مسبقاً أو تجاوزت حد الإرسال المسموح.",
    };
  }

  return {
    step: "verify_otp",
    phone: parsed.data.phone,
    fullName: parsed.data.fullName,
    sentAt: Date.now(),
    info: "تم إرسال رمز التحقق إلى رقم جوالك. بعد تأكيد الرقم سيُرفع طلبك للمراجعة الإدارية.",
  };
}

/**
 * Step 2 (Login & Registration): Verify the 6-digit SMS OTP through Supabase Auth.
 * Redirects pending/rejected/suspended users to /pending-approval and participants to /unauthorized.
 */
export async function verifyPhoneOtpAction(
  prevState: OtpActionState,
  formData: FormData,
): Promise<OtpActionState> {
  const parsed = verifyPhoneOtpSchema.safeParse({
    phone: formData.get("phone") ?? prevState.phone,
    otpCode: formData.get("otpCode"),
  });

  if (!parsed.success) {
    return {
      ...prevState,
      step: "verify_otp",
      error: parsed.error.issues[0]?.message ?? "رمز التحقق غير صالح.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      ...prevState,
      step: "verify_otp",
      error: "لم يتم تهيئة اتصال Supabase بعد.",
    };
  }

  const { data, error } = await supabase.auth.verifyOtp({
    phone: parsed.data.phone,
    token: parsed.data.otpCode,
    type: "sms",
  });

  if (error || !data.user) {
    return {
      ...prevState,
      step: "verify_otp",
      phone: parsed.data.phone,
      error: "رمز التحقق غير صحيح أو انتهت صلاحيته. يرجى المحاولة مرة أخرى.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("account_status, role")
    .eq("id", data.user.id)
    .maybeSingle();

  const decision = evaluateDashboardAccess(profile);
  if (!decision.allowed) {
    redirect(decision.redirectTo);
  }

  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}
