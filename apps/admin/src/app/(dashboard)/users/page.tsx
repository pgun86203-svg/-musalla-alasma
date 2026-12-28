import { Card, Badge, StatusAlert } from "@/components/ui/primitives";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ACCOUNT_STATUS_LABELS_AR, ROLE_LABELS_AR } from "@/lib/domain/auth";
import type { AccountStatus, Profile } from "@/lib/types/database.types";

const STATUS_BADGE: Record<AccountStatus, "amber" | "emerald" | "rose" | "slate"> = {
  pending: "amber",
  active: "emerald",
  rejected: "rose",
  suspended: "rose",
  deactivated: "slate",
};

export default async function UsersPage() {
  const configured = isSupabaseConfigured();
  let profiles: Profile[] = [];

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      profiles = data ?? [];
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">المستخدمون والأدوار</h2>
        <p className="mt-1 text-sm text-slate-600">
          إدارة حسابات المنصة وأدوارها العامة. تغيير الأدوار محصور بالمشرف العام عبر دالة
          محمية وموثّقة في سجل التدقيق.
        </p>
      </div>

      {!configured && (
        <StatusAlert
          type="info"
          message="قم بتهيئة Supabase لعرض قائمة المستخدمين الخاضعة لسياسات RLS."
        />
      )}

      <Card>
        {profiles.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            لا توجد حسابات معروضة حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-3 font-medium">الاسم الكامل</th>
                  <th className="pb-3 font-medium">رقم الجوال</th>
                  <th className="pb-3 font-medium">الدور</th>
                  <th className="pb-3 font-medium">حالة الحساب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profiles.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 font-medium text-slate-900">{p.full_name}</td>
                    <td className="py-3.5 font-mono text-slate-700" dir="ltr">
                      {p.phone}
                    </td>
                    <td className="py-3.5">
                      <Badge variant="blue">{ROLE_LABELS_AR[p.role]}</Badge>
                    </td>
                    <td className="py-3.5">
                      <Badge variant={STATUS_BADGE[p.account_status]}>
                        {ACCOUNT_STATUS_LABELS_AR[p.account_status]}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
