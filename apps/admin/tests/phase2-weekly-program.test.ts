import { describe, it, expect } from "vitest";
import {
  DEFAULT_APP_TIMEZONE,
  formatSessionTimeAr,
  groupSessionsByDay,
  weeklySessionSchema,
} from "@/lib/domain/weekly-program";
import type { WeeklyProgramSession } from "@/lib/types/database.types";

const makeSession = (overrides: Partial<WeeklyProgramSession>): WeeklyProgramSession => ({
  id: "s-1",
  program_id: "p-1",
  department_id: "dept-in-person",
  title: "مجلس التزكية",
  description: null,
  day_of_week: 0,
  start_time: "20:15:00",
  end_time: null,
  time_label_ar: "20:15",
  location: "مصلى الأسماء",
  is_active: true,
  display_order: 1,
  created_at: "2026-12-28T00:00:00Z",
  updated_at: "2026-12-28T00:00:00Z",
  ...overrides,
});

describe("Phase 2 — Weekly Program Domain", () => {
  it("uses Africa/Algiers as the default configurable timezone", () => {
    expect(DEFAULT_APP_TIMEZONE).toBe("Africa/Algiers");
  });

  it("validates weekly sessions with either exact startTime or relative Arabic timeLabelAr", () => {
    const fixedTime = weeklySessionSchema.safeParse({
      programId: "11111111-1111-4111-8111-111111111111",
      title: "مجلس التفسير",
      dayOfWeek: 1,
      startTime: "20:15",
      displayOrder: 2,
    });
    expect(fixedTime.success).toBe(true);

    const fajrSession = weeklySessionSchema.safeParse({
      programId: "11111111-1111-4111-8111-111111111111",
      title: "حلقة تحفيظ الفجر",
      dayOfWeek: 2,
      timeLabelAr: "بعد الفجر",
      displayOrder: 1,
    });
    expect(fajrSession.success).toBe(true);

    const missingTime = weeklySessionSchema.safeParse({
      programId: "11111111-1111-4111-8111-111111111111",
      title: "جلسة بدون وقت",
      dayOfWeek: 3,
      startTime: "",
      timeLabelAr: "",
    });
    expect(missingTime.success).toBe(false);
  });

  it("groups sessions by day and sorts by display_order", () => {
    const grouped = groupSessionsByDay([
      makeSession({ id: "tue-2", day_of_week: 2, title: "حلقات التحفيظ", display_order: 3 }),
      makeSession({ id: "sun-1", day_of_week: 0, title: "مجلس التزكية", display_order: 1 }),
      makeSession({
        id: "tue-1",
        day_of_week: 2,
        title: "حلقة تحفيظ الفجر",
        start_time: null,
        time_label_ar: "بعد الفجر",
        display_order: 1,
      }),
    ]);

    expect(grouped.map((g) => g.dayNameAr)).toEqual(["الأحد", "الثلاثاء"]);
    expect(grouped[1].sessions.map((s) => s.id)).toEqual(["tue-1", "tue-2"]);
    expect(formatSessionTimeAr(grouped[1].sessions[0])).toBe("بعد الفجر");
  });
});
