"use client";

import React, { useActionState } from "react";
import {
  createWeeklySessionAction,
  type WeeklyActionState,
} from "@/actions/weekly-program";
import { DAYS_OF_WEEK_AR } from "@/lib/domain/weekly-program";
import { StatusAlert } from "@/components/ui/primitives";

const initialState: WeeklyActionState = {};

export function CreateWeeklySessionForm({ programId }: { programId: string | null }) {
  const [state, formAction, isPending] = useActionState(
    createWeeklySessionAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="programId" value={programId ?? ""} />

      {state.message && (
        <StatusAlert
          type={state.ok ? "success" : "error"}
          message={state.message}
        />
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="s-title" className="mb-1 block text-xs font-medium text-slate-700">
            عنوان الجلسة *
          </label>
          <input
            id="s-title"
            name="title"
            type="text"
            required
            placeholder="مثال: مجلس التفسير"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>

        <div>
          <label htmlFor="s-day" className="mb-1 block text-xs font-medium text-slate-700">
            اليوم *
          </label>
          <select
            id="s-day"
            name="dayOfWeek"
            defaultValue="0"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          >
            {Object.entries(DAYS_OF_WEEK_AR).map(([day, label]) => (
              <option key={day} value={day}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="s-location" className="mb-1 block text-xs font-medium text-slate-700">
            المكان (اختياري)
          </label>
          <input
            id="s-location"
            name="location"
            type="text"
            placeholder="مثال: مصلى الأسماء"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div>
          <label htmlFor="s-start" className="mb-1 block text-xs font-medium text-slate-700">
            وقت البداية (اختياري)
          </label>
          <input
            id="s-start"
            name="startTime"
            type="time"
            dir="ltr"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>

        <div>
          <label htmlFor="s-end" className="mb-1 block text-xs font-medium text-slate-700">
            وقت النهاية (اختياري)
          </label>
          <input
            id="s-end"
            name="endTime"
            type="time"
            dir="ltr"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>

        <div>
          <label htmlFor="s-label" className="mb-1 block text-xs font-medium text-slate-700">
            وصف التوقيت (مثل: بعد الفجر)
          </label>
          <input
            id="s-label"
            name="timeLabelAr"
            type="text"
            placeholder="مثال: بعد العشاء حتى 20:15"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>

        <div>
          <label htmlFor="s-order" className="mb-1 block text-xs font-medium text-slate-700">
            ترتيب العرض
          </label>
          <input
            id="s-order"
            name="displayOrder"
            type="number"
            min={0}
            defaultValue={1}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
        </div>
      </div>

      <div>
        <label htmlFor="s-desc" className="mb-1 block text-xs font-medium text-slate-700">
          وصف مختصر (اختياري)
        </label>
        <input
          id="s-desc"
          name="description"
          type="text"
          placeholder="ملاحظات أو وصف الجلسة..."
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isPending || !programId}
          className="rounded-xl bg-[#164b8a] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f3564] disabled:opacity-50"
        >
          {isPending ? "جارٍ الإضافة..." : "إضافة جلسة للبرنامج"}
        </button>
      </div>
    </form>
  );
}
