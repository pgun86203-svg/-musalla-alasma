import { Card, Badge, StatusAlert } from "@/components/ui/primitives";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { AuditLog } from "@/lib/types/database.types";

export default async function AuditLogsPage() {
  const configured = isSupabaseConfigured();
  let logs: AuditLog[] = [];

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      logs = data ?? [];
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">سجل التدقيق الأمني</h2>
        <p className="mt-1 text-sm text-slate-600">
          سجل غير قابل للتعديل أو الحذف يوثّق قرارات الاعتماد وتغيير الأدوار والتعيينات
          والإعدادات الحساسة.
        </p>
      </div>

      {!configured && (
        <StatusAlert
          type="info"
          message="قم بتهيئة Supabase لعرض سجل التدقيق الأمني."
        />
      )}

      <Card>
        {logs.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            لا توجد سجلات تدقيق حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-3 font-medium">الإجراء</th>
                  <th className="pb-3 font-medium">الكيان</th>
                  <th className="pb-3 font-medium">التوقيت (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3.5">
                      <Badge variant="blue">{log.action}</Badge>
                    </td>
                    <td className="py-3.5 text-slate-700">{log.entity_type}</td>
                    <td className="py-3.5 font-mono text-xs text-slate-500" dir="ltr">
                      {log.created_at}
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
