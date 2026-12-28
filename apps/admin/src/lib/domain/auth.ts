import type { AccountStatus, AppRole } from "@/lib/types/database.types";

export const DASHBOARD_ROLES: readonly AppRole[] = [
  "teacher",
  "supervisor",
  "department_manager",
  "super_admin",
] as const;

export const ROLE_LABELS_AR: Record<AppRole, string> = {
  participant: "مشارك",
  teacher: "معلم",
  supervisor: "مشرف",
  department_manager: "مدير قسم",
  super_admin: "المشرف العام",
};

export const ACCOUNT_STATUS_LABELS_AR: Record<AccountStatus, string> = {
  pending: "قيد المراجعة",
  active: "مفعّل",
  rejected: "مرفوض",
  suspended: "موقوف مؤقتاً",
  deactivated: "معطّل",
};

export type AccessDecision =
  | { allowed: true }
  | { allowed: false; redirectTo: "/login" | "/pending-approval" | "/unauthorized"; reason: string };

/**
 * Pure domain policy determining whether a user may access protected dashboard routes.
 * Note: This mirrors backend RLS enforcement; backend policies remain the source of truth.
 */
export function evaluateDashboardAccess(
  profile: { account_status: AccountStatus; role: AppRole } | null,
): AccessDecision {
  if (!profile) {
    return {
      allowed: false,
      redirectTo: "/login",
      reason: "يجب تسجيل الدخول للوصول إلى لوحة التحكم.",
    };
  }

  if (profile.account_status !== "active") {
    return {
      allowed: false,
      redirectTo: "/pending-approval",
      reason: "الحساب غير مفعّل بعد أو تم تقييده.",
    };
  }

  if (!DASHBOARD_ROLES.includes(profile.role)) {
    return {
      allowed: false,
      redirectTo: "/unauthorized",
      reason: "لا يملك هذا الحساب صلاحية الوصول إلى لوحة التحكم الإدارية.",
    };
  }

  return { allowed: true };
}
