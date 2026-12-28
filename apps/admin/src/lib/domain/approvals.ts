import type {
  AccountStatus,
  ApprovalDecision,
  AppRole,
} from "@/lib/types/database.types";

export interface ApprovalCheckInput {
  actorId: string;
  actorRole: AppRole;
  actorStatus: AccountStatus;
  targetId: string;
  targetRole: AppRole;
  targetStatus: AccountStatus;
  decision: ApprovalDecision;
  configuredApproverRoles: readonly AppRole[];
}

export type ApprovalCheckResult =
  | { ok: true; nextStatus: AccountStatus }
  | { ok: false; code: string; messageAr: string };

const VALID_TRANSITIONS: Record<ApprovalDecision, { from: readonly AccountStatus[]; to: AccountStatus }> = {
  approved: { from: ["pending", "rejected"], to: "active" },
  rejected: { from: ["pending"], to: "rejected" },
  suspended: { from: ["active"], to: "suspended" },
  reactivated: { from: ["suspended", "deactivated"], to: "active" },
  deactivated: { from: ["active", "suspended"], to: "deactivated" },
};

/**
 * Validates an account approval/status transition before invoking the backend RPC.
 * Enforces:
 * - No self-approval or self-modification
 * - Actor must be active and authorized via configuredApproverRoles (or super_admin)
 * - Non-super_admin cannot alter a super_admin account
 * - Only valid state transitions are permitted
 */
export function validateApprovalDecision(input: ApprovalCheckInput): ApprovalCheckResult {
  if (input.actorId === input.targetId) {
    return {
      ok: false,
      code: "SELF_APPROVAL_FORBIDDEN",
      messageAr: "لا يمكن للمستخدم اعتماد حسابه أو تعديل حالته بنفسه.",
    };
  }

  if (input.actorStatus !== "active") {
    return {
      ok: false,
      code: "ACTOR_INACTIVE",
      messageAr: "يجب أن يكون حساب المراجع مفعّلاً لتنفيذ هذا الإجراء.",
    };
  }

  const isSuperAdmin = input.actorRole === "super_admin";
  const isConfiguredApprover = input.configuredApproverRoles.includes(input.actorRole);

  if (!isSuperAdmin && !isConfiguredApprover) {
    return {
      ok: false,
      code: "APPROVER_UNAUTHORIZED",
      messageAr: "دورك الحالي غير مخوّل بمراجعة واعتماد الحسابات.",
    };
  }

  if (input.targetRole === "super_admin" && !isSuperAdmin) {
    return {
      ok: false,
      code: "TARGET_SUPER_ADMIN_PROTECTED",
      messageAr: "لا يمكن تعديل حالة حساب المشرف العام إلا بواسطة مشرف عام آخر.",
    };
  }

  const transition = VALID_TRANSITIONS[input.decision];
  if (!transition.from.includes(input.targetStatus)) {
    return {
      ok: false,
      code: "INVALID_STATE_TRANSITION",
      messageAr: "لا يمكن تنفيذ هذا القرار على الحالة الحالية للحساب.",
    };
  }

  return { ok: true, nextStatus: transition.to };
}
