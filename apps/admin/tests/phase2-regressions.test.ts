import { describe, it, expect } from "vitest";
import {
  buildActivityMediaPath,
  resolveActivityUpdateDates,
} from "@/lib/domain/activities";
import { resolveWeeklySessionUpdatePayload } from "@/lib/domain/weekly-program";
import { mapRpcErrorToArabic } from "@/lib/domain/rpc-errors";

describe("Phase 2 Corrective Sprint — Data Preservation & Error Propagation Regressions", () => {
  it("preserves existing activity dates when editing unrelated fields", () => {
    const res = resolveActivityUpdateDates({
      existingStartsAt: "2027-01-15T19:00:00.000Z",
      existingEndsAt: "2027-01-15T21:00:00.000Z",
      submittedStartsAt: "",
      submittedEndsAt: undefined,
      clearStartsAt: false,
      clearEndsAt: false,
    });
    expect(res).toEqual({
      startsAt: "2027-01-15T19:00:00.000Z",
      endsAt: "2027-01-15T21:00:00.000Z",
    });
  });

  it("clears activity dates ONLY when clearStartsAt/clearEndsAt is explicitly requested", () => {
    const res = resolveActivityUpdateDates({
      existingStartsAt: "2027-01-15T19:00:00.000Z",
      existingEndsAt: "2027-01-15T21:00:00.000Z",
      clearStartsAt: true,
      clearEndsAt: true,
    });
    expect(res).toEqual({ startsAt: null, endsAt: null });
  });

  it("builds activity-scoped media path when activityId is present", () => {
    expect(
      buildActivityMediaPath({
        departmentId: "dept-1",
        activityId: "act-1",
        fileId: "img-9",
        extension: "webp",
      }),
    ).toBe("dept-1/act-1/img-9.webp");

    expect(
      buildActivityMediaPath({
        departmentId: "dept-1",
        activityId: null,
        fileId: "img-9",
        extension: "jpg",
      }),
    ).toBe("dept-1/img-9.jpg");
  });

  it("preserves all omitted weekly session fields during partial edits", () => {
    const merged = resolveWeeklySessionUpdatePayload(
      {
        start_time: "20:15:00",
        end_time: "21:30:00",
        time_label_ar: "20:15 – 21:30",
        description: "مجلس أسبوعي",
        location: "مصلى الأسماء",
        display_order: 3,
      },
      {
        title: "مجلس التزكية المعدّل",
        dayOfWeek: 0,
      },
    );

    expect(merged).toEqual({
      title: "مجلس التزكية المعدّل",
      dayOfWeek: 0,
      startTime: "20:15:00",
      endTime: "21:30:00",
      timeLabelAr: "20:15 – 21:30",
      description: "مجلس أسبوعي",
      location: "مصلى الأسماء",
      displayOrder: 3,
    });
  });

  it("maps RPC errors into safe Arabic messages without leaking raw SQL internals", () => {
    const forbidden = mapRpcErrorToArabic(
      { code: "42501", message: "permission denied for relation activities" },
      "خطأ عام",
    );
    expect(forbidden.ok).toBe(false);
    expect(forbidden.errorCode).toBe("42501");
    expect(forbidden.message).not.toContain("relation activities");

    const notFound = mapRpcErrorToArabic({ code: "P0002", message: "not found" }, "خطأ عام");
    expect(notFound.ok).toBe(false);
    expect(notFound.errorCode).toBe("P0002");
  });
});
