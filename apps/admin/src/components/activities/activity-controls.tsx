"use client";

import React, { useActionState } from "react";
import {
  setActivityPublicationStatusAction,
  setActivityRegistrationStatusAction,
  updateActivityAction,
  type ActivityActionState,
} from "@/actions/activities";
import { toDateTimeLocalValue } from "@/lib/domain/activities";
import { StatusAlert } from "@/components/ui/primitives";
import type { Activity } from "@/lib/types/database.types";

const initialState: ActivityActionState = {};

export function ActivityStatusControls({ activity }: { activity: Activity }) {
  const [pubState, pubAction, pubPending] = useActionState(
    setActivityPublicationStatusAction,
    initialState,
  );
  const [regState, regAction, regPending] = useActionState(
    setActivityRegistrationStatusAction,
    initialState,
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <form action={pubAction} className="flex items-center gap-1.5">
          <input type="hidden" name="activityId" value={activity.id} />
          <select
            name="publicationStatus"
            defaultValue={activity.publication_status}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value="draft">مسودة</option>
            <option value="published">نشر</option>
            <option value="archived">أرشفة</option>
          </select>
          <button
            type="submit"
            disabled={pubPending}
            className="rounded-lg bg-[#164b8a] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#0f3564] disabled:opacity-50"
          >
            {pubPending ? "..." : "حفظ النشر"}
          </button>
        </form>

        <form action={regAction} className="flex items-center gap-1.5">
          <input type="hidden" name="activityId" value={activity.id} />
          <select
            name="registrationStatus"
            defaultValue={activity.registration_status}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value="open">فتح التسجيل</option>
            <option value="closed">إغلاق التسجيل</option>
            <option value="not_applicable">بدون تسجيل</option>
          </select>
          <button
            type="submit"
            disabled={regPending}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {regPending ? "..." : "حفظ التسجيل"}
          </button>
        </form>
      </div>

      {pubState.message && (
        <StatusAlert type={pubState.ok ? "success" : "error"} message={pubState.message} />
      )}
      {regState.message && (
        <StatusAlert type={regState.ok ? "success" : "error"} message={regState.message} />
      )}
    </div>
  );
}

export function EditActivityForm({ activity }: { activity: Activity }) {
  const [state, formAction, isPending] = useActionState(
    updateActivityAction,
    initialState,
  );

  return (
    <form action={formAction} className="mt-3 space-y-3">
      {state.message && (
        <StatusAlert type={state.ok ? "success" : "error"} message={state.message} />
      )}

      <input type="hidden" name="activityId" value={activity.id} />
      <input type="hidden" name="departmentId" value={activity.department_id} />

      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs text-slate-600">العنوان</label>
          <input
            name="title"
            defaultValue={activity.title}
            required
            minLength={3}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">المكان</label>
          <input
            name="location"
            defaultValue={activity.location ?? ""}
            placeholder="المكان"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">السعة القصوى</label>
          <input
            name="registrationCapacity"
            type="number"
            min={1}
            defaultValue={activity.registration_capacity ?? ""}
            placeholder="غير محددة"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-slate-600">تاريخ ووقت البداية</label>
          <input
            name="startsAt"
            type="datetime-local"
            dir="ltr"
            defaultValue={toDateTimeLocalValue(activity.starts_at)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          {activity.starts_at && (
            <label className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" name="clearStartsAt" />
              <span>مسح تاريخ البداية (تحويله إلى «قريباً»)</span>
            </label>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-600">تاريخ ووقت النهاية</label>
          <input
            name="endsAt"
            type="datetime-local"
            dir="ltr"
            defaultValue={toDateTimeLocalValue(activity.ends_at)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          {activity.ends_at && (
            <label className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" name="clearEndsAt" />
              <span>مسح تاريخ النهاية</span>
            </label>
          )}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs text-slate-600">الوصف</label>
          <input
            name="description"
            defaultValue={activity.description}
            placeholder="الوصف"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">استبدال الصورة (اختياري)</label>
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isPending ? "جارٍ الحفظ..." : "حفظ التعديلات"}
        </button>
      </div>
    </form>
  );
}
