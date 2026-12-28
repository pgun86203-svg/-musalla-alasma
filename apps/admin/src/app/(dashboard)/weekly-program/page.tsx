import { Card, Badge, StatusAlert } from "@/components/ui/primitives";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  DEFAULT_APP_TIMEZONE,
  formatSessionTimeAr,
  groupSessionsByDay,
} from "@/lib/domain/weekly-program";
import { CreateWeeklySessionForm } from "@/components/weekly-program/create-session-form";
import {
  EditWeeklySessionForm,
  WeeklySessionQuickControls,
} from "@/components/weekly-program/session-controls";
import type {
  WeeklyProgram,
  WeeklyProgramSession,
} from "@/lib/types/database.types";

export default async function WeeklyProgramPage() {
  const configured = isSupabaseConfigured();
  let program: WeeklyProgram | null = null;
  let sessions: WeeklyProgramSession[] = [];

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data: programs } = await supabase
        .from("weekly_programs")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(1);

      program = programs?.[0] ?? null;

      if (program) {
        const { data: sessionRows } = await supabase
          .from("weekly_program_sessions")
          .select("*")
          .eq("program_id", program.id)
          .order("day_of_week", { ascending: true })
          .order("display_order", { ascending: true });
        sessions = sessionRows ?? [];
      }
    }
  }

  const grouped = groupSessionsByDay(sessions);
  const timezone = program?.timezone ?? DEFAULT_APP_TIMEZONE;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">إدارة البرنامج الأسبوعي</h2>
          <p className="mt-1 text-sm text-slate-600">
            جدول مرن وقابل للتعديل بالكامل من قاعدة البيانات (المجالس الأسبوعية، حلقات
            التحفيظ، وساعات عمل المكتبة).
          </p>
        </div>
        <Badge variant="blue">المنطقة الزمنية: {timezone}</Badge>
      </div>

      {!configured && (
        <StatusAlert
          type="info"
          message="قم بتهيئة متغيرات Supabase في apps/admin/.env.local لإدارة جلسات البرنامج الأسبوعي الحقيقية."
        />
      )}

      <Card>
        <h3 className="mb-4 text-base font-bold text-slate-900">إضافة جلسة جديدة</h3>
        <CreateWeeklySessionForm programId={program?.id ?? null} />
      </Card>

      {grouped.length === 0 ? (
        <Card>
          <div className="py-10 text-center text-sm text-slate-500">
            لا توجد جلسات مسجلة في البرنامج الأسبوعي حالياً.
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {grouped.map((dayGroup) => (
            <Card key={dayGroup.dayOfWeek} className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-base font-bold text-[#164b8a]">{dayGroup.dayNameAr}</h3>
                <span className="text-xs text-slate-500">
                  {dayGroup.sessions.length} جلسة
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {dayGroup.sessions.map((session, idx) => {
                  const ids = dayGroup.sessions.map((s) => s.id);
                  const moveUpIds = [...ids];
                  if (idx > 0) {
                    [moveUpIds[idx - 1], moveUpIds[idx]] = [
                      moveUpIds[idx],
                      moveUpIds[idx - 1],
                    ];
                  }
                  const moveDownIds = [...ids];
                  if (idx < ids.length - 1) {
                    [moveDownIds[idx], moveDownIds[idx + 1]] = [
                      moveDownIds[idx + 1],
                      moveDownIds[idx],
                    ];
                  }

                  return (
                    <div key={session.id} className="py-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              {session.title}
                            </span>
                            <Badge variant={session.is_active ? "emerald" : "slate"}>
                              {session.is_active ? "نشط" : "معطّل"}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                            <span>التوقيت: {formatSessionTimeAr(session)}</span>
                            {session.location && <span>المكان: {session.location}</span>}
                            {session.description && <span>{session.description}</span>}
                          </div>
                        </div>

                        <WeeklySessionQuickControls
                          session={session}
                          programId={program?.id ?? null}
                          moveUpIds={moveUpIds}
                          moveDownIds={moveDownIds}
                          canMoveUp={idx > 0}
                          canMoveDown={idx < dayGroup.sessions.length - 1}
                        />
                      </div>

                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs font-medium text-[#164b8a]">
                          تعديل الجلسة
                        </summary>
                        <EditWeeklySessionForm session={session} />
                      </details>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
