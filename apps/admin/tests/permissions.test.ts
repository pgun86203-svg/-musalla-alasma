import { describe, it, expect } from "vitest";
import {
  canAccessScopedResource,
  canChangeUserRole,
  type ActorContext,
} from "@/lib/domain/permissions";

describe("Role vs Assignment Permission Boundaries", () => {
  const inPersonDept = "dept-in-person";
  const onlineDept = "dept-online";

  it("supports a single teacher holding multiple simultaneous assignments across both departments", () => {
    const teacher: ActorContext = {
      userId: "teacher-1",
      role: "teacher",
      accountStatus: "active",
      assignments: [
        {
          id: "a1",
          userId: "teacher-1",
          departmentId: inPersonDept,
          targetType: "activity",
          targetId: "activity-1",
          grantedPermissions: ["attendance.write", "progress.write"],
          startsAt: "2026-01-01",
          endsAt: null,
          status: "active",
        },
        {
          id: "a2",
          userId: "teacher-1",
          departmentId: onlineDept,
          targetType: "online_class",
          targetId: "class-9",
          grantedPermissions: ["attendance.write"],
          startsAt: "2026-01-01",
          endsAt: null,
          status: "active",
        },
      ],
    };

    expect(
      canAccessScopedResource(
        teacher,
        {
          departmentId: inPersonDept,
          targetType: "activity",
          targetId: "activity-1",
          requiredPermission: "progress.write",
        },
        "2026-12-28",
      ),
    ).toBe(true);

    expect(
      canAccessScopedResource(
        teacher,
        {
          departmentId: onlineDept,
          targetType: "online_class",
          targetId: "class-9",
          requiredPermission: "attendance.write",
        },
        "2026-12-28",
      ),
    ).toBe(true);

    // Teacher does NOT get automatic department-wide access to unassigned classes
    expect(
      canAccessScopedResource(
        teacher,
        {
          departmentId: onlineDept,
          targetType: "online_class",
          targetId: "class-unassigned",
        },
        "2026-12-28",
      ),
    ).toBe(false);
  });

  it("ending one assignment does not revoke the teacher's other active assignments", () => {
    const teacher: ActorContext = {
      userId: "teacher-1",
      role: "teacher",
      accountStatus: "active",
      assignments: [
        {
          id: "a1",
          userId: "teacher-1",
          departmentId: inPersonDept,
          targetType: "activity",
          targetId: "activity-1",
          grantedPermissions: ["attendance.write"],
          startsAt: "2026-01-01",
          endsAt: "2026-06-01",
          status: "ended",
        },
        {
          id: "a2",
          userId: "teacher-1",
          departmentId: onlineDept,
          targetType: "online_class",
          targetId: "class-9",
          grantedPermissions: ["attendance.write"],
          startsAt: "2026-01-01",
          endsAt: null,
          status: "active",
        },
      ],
    };

    expect(
      canAccessScopedResource(
        teacher,
        { departmentId: inPersonDept, targetType: "activity", targetId: "activity-1" },
        "2026-12-28",
      ),
    ).toBe(false);

    expect(
      canAccessScopedResource(
        teacher,
        { departmentId: onlineDept, targetType: "online_class", targetId: "class-9" },
        "2026-12-28",
      ),
    ).toBe(true);
  });

  it("prevents self role changes and restricts role changes to active super_admin", () => {
    expect(
      canChangeUserRole(
        { userId: "admin-1", role: "super_admin", accountStatus: "active" },
        "admin-1",
      ),
    ).toBe(false);

    expect(
      canChangeUserRole(
        { userId: "mgr-1", role: "department_manager", accountStatus: "active" },
        "user-2",
      ),
    ).toBe(false);

    expect(
      canChangeUserRole(
        { userId: "admin-1", role: "super_admin", accountStatus: "active" },
        "user-2",
      ),
    ).toBe(true);
  });
});
