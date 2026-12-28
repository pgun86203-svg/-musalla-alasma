import { describe, it, expect } from "vitest";
import {
  activityFormSchema,
  filterParticipantVisibleActivities,
  partitionPublishedActivities,
  validateActivityImageFile,
} from "@/lib/domain/activities";
import { canAccessScopedResource, type ActorContext } from "@/lib/domain/permissions";
import type { Activity } from "@/lib/types/database.types";

const makeActivity = (overrides: Partial<Activity>): Activity => ({
  id: "act-1",
  department_id: "dept-in-person",
  title: "دورة تدبر",
  description: "وصف النشاط",
  image_path: null,
  starts_at: null,
  ends_at: null,
  location: "مصلى الأسماء",
  publication_status: "draft",
  registration_status: "not_applicable",
  registration_capacity: null,
  is_archived: false,
  created_by: "admin-1",
  created_at: "2026-12-28T00:00:00Z",
  updated_at: "2026-12-28T00:00:00Z",
  ...overrides,
});

describe("Phase 2 — Activities Domain & Security Rules", () => {
  it("validates activity creation with independent publication and registration statuses", () => {
    const publishedClosed = activityFormSchema.safeParse({
      departmentId: "11111111-1111-4111-8111-111111111111",
      title: "ملتقى قرآني مرتقب",
      description: "نشاط مستقبلي دون تاريخ محدد بعد",
      startsAt: "",
      endsAt: "",
      publicationStatus: "published",
      registrationStatus: "closed",
      registrationCapacity: 50,
    });
    expect(publishedClosed.success).toBe(true);

    const invalidDateOrder = activityFormSchema.safeParse({
      departmentId: "11111111-1111-4111-8111-111111111111",
      title: "نشاط بتواريخ غير صالحة",
      startsAt: "2026-12-30T20:00:00Z",
      endsAt: "2026-12-29T20:00:00Z",
      publicationStatus: "draft",
      registrationStatus: "open",
    });
    expect(invalidDateOrder.success).toBe(false);
  });

  it("hides draft and archived activities from ordinary participants and separates dated vs undated", () => {
    const all: Activity[] = [
      makeActivity({ id: "draft-1", publication_status: "draft", is_archived: false }),
      makeActivity({ id: "arch-1", publication_status: "archived", is_archived: true }),
      makeActivity({
        id: "pub-dated-late",
        publication_status: "published",
        registration_status: "open",
        starts_at: "2027-02-01T19:00:00Z",
      }),
      makeActivity({
        id: "pub-dated-early",
        publication_status: "published",
        registration_status: "closed",
        starts_at: "2027-01-15T19:00:00Z",
      }),
      makeActivity({
        id: "pub-undated",
        publication_status: "published",
        registration_status: "not_applicable",
        starts_at: null,
      }),
    ];

    const visible = filterParticipantVisibleActivities(all);
    expect(visible.map((a) => a.id)).not.toContain("draft-1");
    expect(visible.map((a) => a.id)).not.toContain("arch-1");
    expect(visible).toHaveLength(3);

    const { dated, undated } = partitionPublishedActivities(all);
    expect(dated.map((a) => a.id)).toEqual(["pub-dated-early", "pub-dated-late"]);
    expect(undated.map((a) => a.id)).toEqual(["pub-undated"]);
  });

  it("validates activity image MIME types and 5 MiB limit", () => {
    expect(validateActivityImageFile({ size: 500_000, type: "image/webp" }).ok).toBe(true);
    expect(validateActivityImageFile({ size: 500_000, type: "application/pdf" }).ok).toBe(
      false,
    );
    expect(
      validateActivityImageFile({ size: 6 * 1024 * 1024, type: "image/jpeg" }).ok,
    ).toBe(false);
  });

  it("enforces department-scoped authorization for activity management", () => {
    const inPersonManager: ActorContext = {
      userId: "mgr-1",
      role: "department_manager",
      accountStatus: "active",
      assignments: [
        {
          id: "a1",
          userId: "mgr-1",
          departmentId: "dept-in-person",
          targetType: "department",
          targetId: null,
          grantedPermissions: ["activities.manage"],
          startsAt: "2026-01-01",
          endsAt: null,
          status: "active",
        },
      ],
    };

    expect(
      canAccessScopedResource(
        inPersonManager,
        { departmentId: "dept-in-person", targetType: "activity", targetId: "act-1" },
        "2026-12-28",
      ),
    ).toBe(true);

    expect(
      canAccessScopedResource(
        inPersonManager,
        { departmentId: "dept-online", targetType: "activity", targetId: "act-2" },
        "2026-12-28",
      ),
    ).toBe(false);
  });
});
