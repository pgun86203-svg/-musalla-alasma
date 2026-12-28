"use client";

import React, { useActionState } from "react";
import {
  createActivityAction,
  type ActivityActionState,
} from "@/actions/activities";
import { StatusAlert } from "@/components/ui/primitives";
import type { Department } from "@/lib/types/database.types";

const initialState: ActivityActionState = {};

export function CreateActivityForm({
  departments,
}: {
  departments: readonly Department[];
}) {
  const [state, formAction, isPending] = useActionState(
    createActivityAction,
    initialState,
  );

  const defaultDeptId =
    departments.find((d) => d.code === "in_person")?.id ?? departments[0]?.id ?? "";

  return (
    <form action={formAction} className="space-y-4">
      {state.message && (
        <StatusAlert
          type={state.ok ? "success" : "error"}
          message={state.message}
        />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="title" className="mb-1 block text-xs font-medium text-slate-700">
            عنوان النشاط أو الإعلان *
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            minLength={3}
            placeholder="مثال: دورة تدبر سورة الكهف"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>

        <div>
          <label htmlFor="departmentId" className="mb-1 block text-xs font-medium text-slate-700">
            القسم *
          </label>
          <select
            id="departmentId"
            name="departmentId"
            defaultValue={defaultDeptId}
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          >
            {departments.length === 0 ? (
              <option value="">بانتظار تحميل الأقسام من Supabase</option>
            ) : (
              departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name_ar}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="description" className="mb-1 block text-xs font-medium text-slate-700">
          الوصف والتفاصيل
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          placeholder="تفاصيل النشاط ومحاوره..."
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="startsAt" className="mb-1 block text-xs font-medium text-slate-700">
            تاريخ ووقت البداية (اختياري)
          </label>
          <input
            id="startsAt"
            name="startsAt"
            type="datetime-local"
            dir="ltr"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>

        <div>
          <label htmlFor="endsAt" className="mb-1 block text-xs font-medium text-slate-700">
            تاريخ ووقت النهاية (اختياري)
          </label>
          <input
            id="endsAt"
            name="endsAt"
            type="datetime-local"
            dir="ltr"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>

        <div>
          <label htmlFor="location" className="mb-1 block text-xs font-medium text-slate-700">
            المكان (اختياري)
          </label>
          <input
            id="location"
            name="location"
            type="text"
            placeholder="مثال: قاعة مصلى الأسماء"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div>
          <label
            htmlFor="publicationStatus"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            حالة النشر (مستقلة)
          </label>
          <select
            id="publicationStatus"
            name="publicationStatus"
            defaultValue="draft"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          >
            <option value="draft">مسودة (مخفي عن المشاركين)</option>
            <option value="published">منشور</option>
            <option value="archived">مؤرشف</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="registrationStatus"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            حالة التسجيل (مستقلة)
          </label>
          <select
            id="registrationStatus"
            name="registrationStatus"
            defaultValue="not_applicable"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          >
            <option value="not_applicable">بدون تسجيل</option>
            <option value="open">التسجيل مفتوح</option>
            <option value="closed">التسجيل مغلق</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="registrationCapacity"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            السعة القصوى (اختياري)
          </label>
          <input
            id="registrationCapacity"
            name="registrationCapacity"
            type="number"
            min={1}
            placeholder="غير محددة"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>

        <div>
          <label htmlFor="image" className="mb-1 block text-xs font-medium text-slate-700">
            صورة النشاط (JPG/PNG/WEBP ≤ 5MB)
          </label>
          <input
            id="image"
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isPending || departments.length === 0}
          className="rounded-xl bg-[#164b8a] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f3564] disabled:opacity-50"
        >
          {isPending ? "جارٍ الحفظ..." : "إضافة النشاط"}
        </button>
      </div>
    </form>
  );
}
