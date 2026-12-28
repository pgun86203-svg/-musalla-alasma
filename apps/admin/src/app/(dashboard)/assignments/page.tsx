import { Card, Badge, StatusAlert } from "@/components/ui/primitives";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { StaffAssignment } from "@/lib/types/database.types";

const STATUS_LABELS: Record<StaffAssignment["status"], string> = {
  active: "نشط",
  ended: "منتهي",
  suspended: "موقوف",
};

export default async function AssignmentsPage() {
  const configured = isSupabaseConfigured();
  let assignments: StaffAssignment[] = [];

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("staff_assignments")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      assignments = data ?? [];
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">تعيينات المعلمين والمشرفين</h2>
        <p className="mt-1 text-sm text-slate-600">
          يدعم حساب المعلم الواحد عدة تعيينات متزامنة في الجانب الحضوري ومقرأة آل أسماء.
          إنهاء تعيين واحد لا يؤثر على بقية التعيينات ولا على الحساب.
        </p>
      </div>

      {!configured && (
        <StatusAlert
          type="info"
          message="قم بتهيئة Supabase لعرض وإدارة تعيينات الكادر التعليمي والإشرافي."
        />
      )}

      <Card>
        {assignments.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            لا توجد تعيينات مسجلة حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-3 font-medium">نوع النطاق</th>
                  <th className="pb-3 font-medium">تاريخ البدء</th>
                  <th className="pb-3 font-medium">تاريخ الانتهاء</th>
                  <th className="pb-3 font-medium">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3.5 font-medium text-slate-900">{a.target_type}</td>
                    <td className="py-3.5 text-slate-700" dir="ltr">
                      {a.starts_at}
                    </td>
                    <td className="py-3.5 text-slate-700" dir="ltr">
                      {a.ends_at ?? "مفتوح"}
                    </td>
                    <td className="py-3.5">
                      <Badge variant={a.status === "active" ? "emerald" : "slate"}>
                        {STATUS_LABELS[a.status]}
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
