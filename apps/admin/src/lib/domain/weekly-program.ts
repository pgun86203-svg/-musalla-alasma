import { z } from "zod";
import type { WeeklyProgramSession } from "@/lib/types/database.types";

export const DEFAULT_APP_TIMEZONE = "Africa/Algiers";

export const DAYS_OF_WEEK_AR: Record<number, string> = {
  0: "الأحد",
  1: "الاثنين",
  2: "الثلاثاء",
  3: "الأربعاء",
  4: "الخميس",
  5: "الجمعة",
  6: "السبت",
};

const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export const weeklySessionSchema = z
  .object({
    programId: z.string().uuid("معرّف البرنامج الأسبوعي غير صالح."),
    title: z
      .string()
      .trim()
      .min(2, "عنوان الجلسة يجب أن يتكون من حرفين على الأقل.")
      .max(160, "عنوان الجلسة طويل جداً."),
    description: z.string().trim().max(1000).optional().or(z.literal("")),
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: z
      .string()
      .trim()
      .refine((v) => v === "" || TIME_HH_MM_REGEX.test(v), "صيغة وقت البداية غير صحيحة.")
      .optional()
      .or(z.literal("")),
    endTime: z
      .string()
      .trim()
      .refine((v) => v === "" || TIME_HH_MM_REGEX.test(v), "صيغة وقت النهاية غير صحيحة.")
      .optional()
      .or(z.literal("")),
    timeLabelAr: z.string().trim().max(120).optional().or(z.literal("")),
    location: z.string().trim().max(160).optional().or(z.literal("")),
    displayOrder: z.coerce.number().int().min(0).default(0),
  })
  .refine((d) => Boolean(d.startTime || d.timeLabelAr), {
    message: "يرجى تحديد وقت البداية أو كتابة وصف التوقيت (مثل: بعد الفجر).",
    path: ["startTime"],
  })
  .refine(
    (d) => {
      if (d.startTime && d.endTime) {
        return d.endTime > d.startTime;
      }
      return true;
    },
    {
      message: "وقت النهاية يجب أن يكون بعد وقت البداية.",
      path: ["endTime"],
    },
  );

export function formatSessionTimeAr(session: Pick<WeeklyProgramSession, "start_time" | "end_time" | "time_label_ar">): string {
  if (session.time_label_ar && session.time_label_ar.trim().length > 0) {
    return session.time_label_ar.trim();
  }
  const start = session.start_time ? session.start_time.slice(0, 5) : "";
  const end = session.end_time ? session.end_time.slice(0, 5) : "";
  if (start && end) return `${start} – ${end}`;
  return start || "يُحدد لاحقاً";
}

export function groupSessionsByDay(
  sessions: readonly WeeklyProgramSession[],
): Array<{ dayOfWeek: number; dayNameAr: string; sessions: WeeklyProgramSession[] }> {
  const byDay = new Map<number, WeeklyProgramSession[]>();
  for (const s of sessions) {
    const list = byDay.get(s.day_of_week) ?? [];
    list.push(s);
    byDay.set(s.day_of_week, list);
  }

  return Array.from(byDay.entries())
    .sort(([a], [b]) => a - b)
    .map(([dayOfWeek, list]) => ({
      dayOfWeek,
      dayNameAr: DAYS_OF_WEEK_AR[dayOfWeek] ?? "",
      sessions: list.sort((a, b) => a.display_order - b.display_order),
    }));
}

export interface WeeklySessionUpdateInput {
  title: string;
  dayOfWeek: number;
  startTime?: string | null;
  endTime?: string | null;
  timeLabelAr?: string | null;
  description?: string | null;
  location?: string | null;
  displayOrder?: number | null;
  clearStartTime?: boolean;
  clearEndTime?: boolean;
}

/**
 * Merges submitted weekly session fields with existing values so omitted fields
 * are never silently overwritten with null or zero.
 */
export function resolveWeeklySessionUpdatePayload(
  existing: Pick<
    WeeklyProgramSession,
    "start_time" | "end_time" | "time_label_ar" | "description" | "location" | "display_order"
  >,
  submitted: WeeklySessionUpdateInput,
): {
  title: string;
  dayOfWeek: number;
  startTime: string | null;
  endTime: string | null;
  timeLabelAr: string | null;
  description: string | null;
  location: string | null;
  displayOrder: number;
} {
  const startTime = submitted.clearStartTime
    ? null
    : submitted.startTime !== undefined
      ? submitted.startTime?.trim() || null
      : existing.start_time;

  const endTime = submitted.clearEndTime
    ? null
    : submitted.endTime !== undefined
      ? submitted.endTime?.trim() || null
      : existing.end_time;

  const timeLabelAr =
    submitted.timeLabelAr !== undefined
      ? submitted.timeLabelAr?.trim() || null
      : existing.time_label_ar;

  const description =
    submitted.description !== undefined
      ? submitted.description?.trim() || null
      : existing.description;

  const location =
    submitted.location !== undefined
      ? submitted.location?.trim() || null
      : existing.location;

  const displayOrder =
    submitted.displayOrder !== undefined && submitted.displayOrder !== null
      ? submitted.displayOrder
      : existing.display_order;

  return {
    title: submitted.title.trim(),
    dayOfWeek: submitted.dayOfWeek,
    startTime,
    endTime,
    timeLabelAr,
    description,
    location,
    displayOrder,
  };
}
