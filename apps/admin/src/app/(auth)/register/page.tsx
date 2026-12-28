"use client";

import React, { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import {
  sendRegisterOtpAction,
  verifyPhoneOtpAction,
  type OtpActionState,
} from "@/actions/auth";
import { OTP_POLICY } from "@/lib/domain/phone";
import { LogoPlaceholder } from "@/components/ui/logo-placeholder";
import { Card, StatusAlert } from "@/components/ui/primitives";

const initialOtpState: OtpActionState = { step: "enter_phone" };

export default function RegisterPage() {
  const [sendState, sendFormAction, isSending] = useActionState(
    sendRegisterOtpAction,
    initialOtpState,
  );
  const [verifyState, verifyFormAction, isVerifying] = useActionState(
    verifyPhoneOtpAction,
    initialOtpState,
  );
  const [cooldown, setCooldown] = useState(0);

  const isVerifyStep = sendState.step === "verify_otp" || verifyState.step === "verify_otp";
  const activePhone = verifyState.phone ?? sendState.phone ?? "";
  const activeFullName = verifyState.fullName ?? sendState.fullName ?? "";
  const activeError = isVerifyStep ? verifyState.error : sendState.error;

  useEffect(() => {
    if (sendState.step === "verify_otp" && sendState.sentAt) {
      setCooldown(OTP_POLICY.RESEND_COOLDOWN_SECONDS);
    }
  }, [sendState.step, sendState.sentAt]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#eef4fb] to-[#f6f8fc] p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <LogoPlaceholder />
        </div>

        <Card>
          <div className="mb-6">
            <h1 className="text-xl font-bold text-slate-900">طلب إنشاء حساب جديد</h1>
            <p className="mt-1 text-sm text-slate-600">
              التسجيل برقم الجوال فقط. بعد تأكيد رقمك برمز SMS سيبقى الحساب قيد المراجعة حتى تعتمده الإدارة.
            </p>
          </div>

          {activeError && (
            <div className="mb-4">
              <StatusAlert type="error" message={activeError} />
            </div>
          )}

          {isVerifyStep && sendState.info && !verifyState.error && (
            <div className="mb-4">
              <StatusAlert type="info" message={sendState.info} />
            </div>
          )}

          {!isVerifyStep ? (
            <form action={sendFormAction} className="space-y-4">
              <div>
                <label
                  htmlFor="fullName"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  الاسم الكامل
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  required
                  minLength={2}
                  placeholder="مثال: عبد الله بن محمد"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#164b8a] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  رقم الجوال (بالصيغة الدولية)
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  required
                  dir="ltr"
                  autoComplete="tel"
                  placeholder="+9665XXXXXXXX"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left text-sm outline-none transition focus:border-[#164b8a] focus:ring-2 focus:ring-blue-100"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  يرتبط كل رقم جوال بحساب واحد فقط. لا يُطلب بريد إلكتروني.
                </p>
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="w-full rounded-xl bg-[#164b8a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f3564] disabled:opacity-60"
              >
                {isSending ? "جارٍ إرسال رمز التحقق..." : "إرسال رمز التحقق (SMS)"}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <form action={verifyFormAction} className="space-y-4">
                <input type="hidden" name="phone" value={activePhone} />
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
                  الرقم المستهدف:{" "}
                  <span dir="ltr" className="font-mono font-semibold text-slate-900">
                    {activePhone}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="otpCode"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    رمز التحقق (6 أرقام)
                  </label>
                  <input
                    id="otpCode"
                    name="otpCode"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    dir="ltr"
                    placeholder="000000"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.4em] outline-none transition focus:border-[#164b8a] focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isVerifying}
                  className="w-full rounded-xl bg-[#164b8a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f3564] disabled:opacity-60"
                >
                  {isVerifying ? "جارٍ التحقق..." : "تأكيد الرقم وإرسال الطلب"}
                </button>
              </form>

              <form action={sendFormAction} className="flex items-center justify-between pt-1">
                <input type="hidden" name="fullName" value={activeFullName} />
                <input type="hidden" name="phone" value={activePhone} />
                <button
                  type="submit"
                  disabled={cooldown > 0 || isSending}
                  className="text-xs font-semibold text-[#164b8a] hover:underline disabled:text-slate-400 disabled:no-underline"
                >
                  {cooldown > 0
                    ? `إعادة إرسال الرمز بعد ${cooldown} ثانية`
                    : "إعادة إرسال رمز التحقق"}
                </button>
                <Link href="/register" className="text-xs text-slate-500 hover:underline">
                  تعديل البيانات
                </Link>
              </form>
            </div>
          )}

          <div className="mt-6 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
            لديك حساب بالفعل؟{" "}
            <Link href="/login" className="font-semibold text-[#164b8a] hover:underline">
              تسجيل الدخول برقم الجوال
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
