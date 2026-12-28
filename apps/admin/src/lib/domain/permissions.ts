import type {
  AccountStatus,
  AppRole,
  AssignmentStatus,
  AssignmentTargetType,
} from "@/lib/types/database.types";

export interface AssignmentRecord {
  id: string;
  userId: string;
  departmentId: string;
  targetType: AssignmentTargetType;
  targetId: string | null;
  grantedPermissions: readonly string[];
  startsAt: string; // YYYY-MM-DD
  endsAt: string | null; // YYYY-MM-DD
  status: AssignmentStatus;
}

export interface ActorContext {
  userId: string;
  role: AppRole;
  accountStatus: AccountStatus;
  assignments: readonly AssignmentRecord[];
}

export function isAssignmentCurrentlyActive(
  assignment: AssignmentRecord,
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
): boolean {
  if (assignment.status !== "active") return false;
  if (assignment.startsAt > referenceDateIso) return false;
  if (assignment.endsAt !== null && assignment.endsAt < referenceDateIso) return false;
  return true;
}

/**
 * Evaluates whether an actor is authorized to access a specific scoped resource
 * (class, activity, course, camp, or department).
 *
 * Key architectural rules:
 * - Role defines general authority; Assignment defines specific scope.
 * - Teachers NEVER get automatic department-wide access.
 * - Ending one assignment does not affect other active assignments.
 */
export function canAccessScopedResource(
  actor: ActorContext,
  scope: {
    departmentId: string;
    targetType: AssignmentTargetType;
    targetId: string | null;
    requiredPermission?: string;
  },
  referenceDateIso?: string,
): boolean {
  if (actor.accountStatus !== "active") return false;
  if (actor.role === "super_admin") return true;
  if (actor.role === "participant") return false;

  const activeAssignments = actor.assignments.filter(
    (a) => a.userId === actor.userId && isAssignmentCurrentlyActive(a, referenceDateIso),
  );

  for (const assignment of activeAssignments) {
    if (assignment.departmentId !== scope.departmentId) continue;

    // Department managers with an active department-level assignment can access resources in that department
    if (actor.role === "department_manager" && assignment.targetType === "department") {
      return true;
    }

    // Teachers & supervisors must match the specific target scope (no automatic department-wide access)
    const targetMatches =
      assignment.targetType === scope.targetType && assignment.targetId === scope.targetId;

    if (!targetMatches) continue;

    if (
      scope.requiredPermission &&
      !assignment.grantedPermissions.includes(scope.requiredPermission)
    ) {
      continue;
    }

    return true;
  }

  return false;
}

/**
 * Checks whether an actor can change another user's role.
 */
export function canChangeUserRole(
  actor: Pick<ActorContext, "userId" | "role" | "accountStatus">,
  targetUserId: string,
): boolean {
  if (actor.accountStatus !== "active") return false;
  if (actor.role !== "super_admin") return false;
  if (actor.userId === targetUserId) return false;
  return true;
}
