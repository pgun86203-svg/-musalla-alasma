"use client";

import React, { useActionState } from "react";
import {
  reorderWeeklySessionsAction,
  toggleWeeklySessionActiveAction,
  updateWeeklySessionAction,
  type WeeklyActionState,
} from "@/actions/weekly-program";
import { DAYS_OF_WEEK_AR } from "@/lib/domain/weekly-program";
import { StatusAlert } from "@/components/ui/primitives";
import type { WeeklyProgramSession } from "@/lib/types/database.types";

const initialState: WeeklyActionState = {};

export function WeeklySessionQuickControls({
  session,
  programId,
  moveUpIds,
  moveDownIds,
  canMoveUp,
  canMoveDown,
}: {
  session: WeeklyProgramSession;
  programId: string | null;
  moveUpIds: string[];
  moveDownIds: string[];
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const [toggleState, toggleAction, togglePending] = useActionState(
    toggleWeeklySessionActiveAction,
    initialState,
  );
  const [reorderState, reorderAction, reorderPending] = useActionState(
    reorderWeeklySessionsAction,
    initialState,
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {programId && canMoveUp && (
          <form action={reorderAction}>
            <input type="hidden" name="programId" value={programId} />
            <input type="hidden" name="orderedSessionIds" value={moveUpIds.join(",")} />
            <button
              type="submit"
              disabled={reorderPending}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              title="تحريك لأعلى"
            >
              ↑
            </button>
          </form>
        )}

        {programId && canMoveDown && (
          <form action={reorderAction}>
            <input type="hidden" name="programId" value={programId} />
            <input type="hidden" name="orderedSessionIds" value={moveDownIds.join(",")} />
            <button
              type="submit"
              disabled={reorderPending}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              title="تحريك لأسفل"
            >
              ↓
            </button>
          </form>
        )}

        <form action={toggleAction}>
          <input type="hidden" name="sessionId" value={session.id} />
          <input
            type="hidden"
            name="isActive"
            value={session.is_active ? "false" : "true"}
          />
          <button
            type="submit"
            disabled={togglePending}
            className={`rounded-lg px-3 py-1 text-xs font-medium disabled:opacity-50 ${
              session.is_active
                ? "border border-rose-200 text-rose-700 hover:bg-rose-50"
                : "bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            {togglePending ? "..." : session.is_active ? "تعطيل" : "إعادة تفعيل"}
          </button>
        </form>
      </div>

      {toggleState.message && (
        <StatusAlert
          type={toggleState.ok ? "success" : "error"}
          message={toggleState.message}
        />
      )}
      {reorderState.message && (
        <StatusAlert
          type={reorderState.ok ? "success" : "error"}
          message={reorderState.message}
        />
      )}
    </div>
  );
}

export function EditWeeklySessionForm({
  session,
}: {
  session: WeeklyProgramSession;
}) {
  const [state, formAction, isPending] = useActionState(
    updateWeeklySessionAction,
    initialState,
  );

  return (
    <form action={formAction} className="mt-3 space-y-3">
      {state.message && (
        <StatusAlert type={state.ok ? "success" : "error"} message={state.message} />
      )}

      <input type="hidden" name="sessionId" value={session.id} />
      <input type="hidden" name="programId" value={session.program_id} />

      <div className="grid gap-2 md:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs text-slate-600">عنوان الجلسة</label>
          <input
            name="title"
            defaultValue={session.title}
            required
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">اليوم</label>
          <select
            name="dayOfWeek"
            defaultValue={String(session.day_of_week)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            {Object.entries(DAYS_OF_WEEK_AR).map(([day, label]) => (
              <option key={day} value={day}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">وقت البداية</label>
          <input
            name="startTime"
            type="time"
            dir="ltr"
            defaultValue={session.start_time?.slice(0, 5) ?? ""}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">وقت النهاية</label>
          <input
            name="endTime"
            type="time"
            dir="ltr"
            defaultValue={session.end_time?.slice(0, 5) ?? ""}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="grid gap-2 md:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs text-slate-600">وصف التوقيت</label>
          <input
            name="timeLabelAr"
            defaultValue={session.time_label_ar ?? ""}
            placeholder="مثال: بعد الفجر"
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">المكان</label>
          <input
            name="location"
            defaultValue={session.location ?? ""}
            placeholder="المكان"
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">الوصف</label>
          <input
            name="description"
            defaultValue={session.description ?? ""}
            placeholder="الوصف"
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">ترتيب العرض</label>
          <input
            name="displayOrder"
            type="number"
            min={0}
            defaultValue={session.display_order}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
