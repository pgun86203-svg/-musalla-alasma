import { z } from "zod";
import { normalizePhoneToE164, OTP_CODE_REGEX } from "@/lib/domain/phone";

export const phoneE164Schema = z
  .string()
  .trim()
  .min(8, "يرجى إدخال رقم جوال دولي صحيح.")
  .transform((val) => normalizePhoneToE164(val))
  .refine((val): val is string => val !== null, {
    message: "يرجى إدخال رقم الجوال بالصيغة الدولية الصحيحة (مثال: +9665XXXXXXXX).",
  });

export const sendLoginOtpSchema = z.object({
  phone: phoneE164Schema,
});

export const sendRegisterOtpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "الاسم الكامل يجب أن يتكون من حرفين على الأقل.")
    .max(120, "الاسم الكامل طويل جداً."),
  phone: phoneE164Schema,
  preferredDepartmentId: z.string().uuid().optional().or(z.literal("")),
});

export const verifyPhoneOtpSchema = z.object({
  phone: phoneE164Schema,
  otpCode: z
    .string()
    .trim()
    .transform((val) =>
      val
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)),
    )
    .refine((val) => OTP_CODE_REGEX.test(val), {
      message: "رمز التحقق يجب أن يتكون من 6 أرقام.",
    }),
});

export const reviewAccountSchema = z.object({
  targetUserId: z.string().uuid("معرّف المستخدم غير صالح."),
  decision: z.enum(["approved", "rejected", "suspended", "reactivated", "deactivated"]),
  reason: z.string().trim().max(500, "السبب يجب ألا يتجاوز 500 حرف.").optional(),
});

export const changeRoleSchema = z.object({
  targetUserId: z.string().uuid("معرّف المستخدم غير صالح."),
  newRole: z.enum([
    "participant",
    "teacher",
    "supervisor",
    "department_manager",
    "super_admin",
  ]),
  reason: z.string().trim().max(500).optional(),
});
