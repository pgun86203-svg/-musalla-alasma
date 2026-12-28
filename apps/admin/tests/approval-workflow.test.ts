import { describe, it, expect } from "vitest";
import { validateApprovalDecision } from "@/lib/domain/approvals";

describe("Account Approval State Machine & Boundaries", () => {
  it("forbids self-approval even for super_admin", () => {
    const res = validateApprovalDecision({
      actorId: "user-1",
      actorRole: "super_admin",
      actorStatus: "active",
      targetId: "user-1",
      targetRole: "super_admin",
      targetStatus: "pending",
      decision: "approved",
      configuredApproverRoles: ["super_admin"],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("SELF_APPROVAL_FORBIDDEN");
  });

  it("forbids non-configured roles from approving accounts", () => {
    const res = validateApprovalDecision({
      actorId: "sup-1",
      actorRole: "supervisor",
      actorStatus: "active",
      targetId: "user-2",
      targetRole: "participant",
      targetStatus: "pending",
      decision: "approved",
      configuredApproverRoles: ["super_admin"],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("APPROVER_UNAUTHORIZED");
  });

  it("allows configured approver role to approve a pending participant", () => {
    const res = validateApprovalDecision({
      actorId: "mgr-1",
      actorRole: "department_manager",
      actorStatus: "active",
      targetId: "user-2",
      targetRole: "participant",
      targetStatus: "pending",
      decision: "approved",
      configuredApproverRoles: ["super_admin", "department_manager"],
    });
    expect(res).toEqual({ ok: true, nextStatus: "active" });
  });

  it("forbids non-super_admin from suspending a super_admin", () => {
    const res = validateApprovalDecision({
      actorId: "mgr-1",
      actorRole: "department_manager",
      actorStatus: "active",
      targetId: "admin-1",
      targetRole: "super_admin",
      targetStatus: "active",
      decision: "suspended",
      configuredApproverRoles: ["super_admin", "department_manager"],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("TARGET_SUPER_ADMIN_PROTECTED");
  });

  it("rejects invalid state transitions (e.g., suspending a pending account)", () => {
    const res = validateApprovalDecision({
      actorId: "admin-1",
      actorRole: "super_admin",
      actorStatus: "active",
      targetId: "user-2",
      targetRole: "participant",
      targetStatus: "pending",
      decision: "suspended",
      configuredApproverRoles: ["super_admin"],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("INVALID_STATE_TRANSITION");
  });
});
