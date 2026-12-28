import { Card, Badge, StatusAlert } from "@/components/ui/primitives";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ACCOUNT_STATUS_LABELS_AR, ROLE_LABELS_AR } from "@/lib/domain/auth";
import { reviewAccountAction } from "@/actions/approvals";
import type { Profile } from "@/lib/types/database.types";

async function handleApprovalForm(formData: FormData) {
  "use server";
  await reviewAccountAction(formData);
}

export default async function ApprovalsPage() {
  const configured = isSupabaseConfigured();
  let pendingProfiles: Profile[] = [];

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("account_status", "pending")
        .order("created_at", { ascending: true });
      pendingProfiles = data ?? [];
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">اعتماد الحسابات الجديدة</h2>
        <p className="mt-1 text-sm text-slate-600">
          جميع الحسابات المسجلة برقم الجوال تبقى قيد المراجعة حتى تُعتمد من الجهة المخوّلة.
          كل قرار يُحفظ في سجل الاعتمادات وسجل التدقيق الأمني.
        </p>
      </div>

      {!configured && (
        <StatusAlert
          type="info"
          message="قم بتهيئة متغيرات Supabase في apps/admin/.env.local لإظهار طلبات الاعتماد الحقيقية."
        />
      )}

      <Card>
        {pendingProfiles.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            لا توجد طلبات حسابات معلقة حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-3 font-medium">الاسم الكامل</th>
                  <th className="pb-3 font-medium">رقم الجوال (E.164)</th>
                  <th className="pb-3 font-medium">التحقق الهاتفي</th>
                  <th className="pb-3 font-medium">الدور</th>
                  <th className="pb-3 font-medium">الحالة</th>
                  <th className="pb-3 font-medium">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingProfiles.map((profile) => (
                  <tr key={profile.id}>
                    <td className="py-3.5 font-medium text-slate-900">{profile.full_name}</td>
                    <td className="py-3.5 font-mono text-slate-700" dir="ltr">
                      {profile.phone}
                    </td>
                    <td className="py-3.5">
                      <Badge variant={profile.phone_verified_at ? "emerald" : "amber"}>
                        {profile.phone_verified_at ? "مؤكّد (SMS)" : "غير مؤكّد"}
                      </Badge>
                    </td>
                    <td className="py-3.5">{ROLE_LABELS_AR[profile.role]}</td>
                    <td className="py-3.5">
                      <Badge variant="amber">
                        {ACCOUNT_STATUS_LABELS_AR[profile.account_status]}
                      </Badge>
                    </td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-2">
                        <form action={handleApprovalForm}>
                          <input type="hidden" name="targetUserId" value={profile.id} />
                          <input type="hidden" name="decision" value="approved" />
                          <button
                            type="submit"
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            اعتماد
                          </button>
                        </form>
                        <form action={handleApprovalForm}>
                          <input type="hidden" name="targetUserId" value={profile.id} />
                          <input type="hidden" name="decision" value="rejected" />
                          <button
                            type="submit"
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            رفض
                          </button>
                        </form>
                      </div>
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
