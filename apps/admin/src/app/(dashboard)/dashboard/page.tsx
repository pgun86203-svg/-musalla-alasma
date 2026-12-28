import Link from "next/link";
import { UserCheck, Users, Briefcase, ShieldCheck } from "lucide-react";
import { Card, Badge, StatusAlert } from "@/components/ui/primitives";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function DashboardOverviewPage() {
  const configured = isSupabaseConfigured();
  let pendingCount = 0;
  let activeUsersCount = 0;
  let activeAssignmentsCount = 0;
  let recentAuditsCount = 0;

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const [pendingRes, activeRes, assignRes, auditRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("account_status", "pending"),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("account_status", "active"),
        supabase
          .from("staff_assignments")
          .select("id", { count: "exact", head: true })
          .eq("status", "active"),
        supabase.from("audit_logs").select("id", { count: "exact", head: true }),
      ]);

      pendingCount = pendingRes.count ?? 0;
      activeUsersCount = activeRes.count ?? 0;
      activeAssignmentsCount = assignRes.count ?? 0;
      recentAuditsCount = auditRes.count ?? 0;
    }
  }

  const stats = [
    {
      label: "طلبات بانتظار الاعتماد",
      value: pendingCount,
      href: "/approvals",
      icon: UserCheck,
      accent: "text-amber-700 bg-amber-50",
    },
    {
      label: "الحسابات المفعّلة",
      value: activeUsersCount,
      href: "/users",
      icon: Users,
      accent: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "التعيينات النشطة",
      value: activeAssignmentsCount,
      href: "/assignments",
      icon: Briefcase,
      accent: "text-blue-700 bg-blue-50",
    },
    {
      label: "سجلات التدقيق الأمني",
      value: recentAuditsCount,
      href: "/audit-logs",
      icon: ShieldCheck,
      accent: "text-slate-700 bg-slate-100",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">نظرة عامة على المنصة</h2>
          <p className="mt-1 text-sm text-slate-600">
            البنية التأسيسية لمنصة مصلى الأسماء (الجانب الحضوري + مقرأة آل أسماء).
          </p>
        </div>
        <Badge variant="blue">المرحلة 1 — التأسيس</Badge>
      </div>

      {!configured && (
        <StatusAlert
          type="warning"
          title="اتصال Supabase غير مهيأ بعد"
          message="أضف NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY في apps/admin/.env.local وفعّل مزود SMS OTP في Supabase لعرض البيانات الحية."
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className="block transition hover:-translate-y-0.5">
              <Card className="h-full">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-600">{item.label}</span>
                  <span className={`rounded-xl p-2.5 ${item.accent}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
                <div className="mt-4 text-3xl font-bold text-slate-900">{item.value}</div>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">الجانب الحضوري</h3>
            <Badge variant="blue">قسم رئيسي</Badge>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            يضم الأنشطة الحضورية، البرنامج الأسبوعي، نظام السرد والمراجعة، اليوم القرآني،
            والمكتبة. ستُفعّل وحداته التشغيلية في المرحلة الثانية.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">مقرأة آل أسماء</h3>
            <Badge variant="blue">قسم رئيسي</Badge>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            تضم حلقات التحفيظ، دروس التجويد، تصحيح التلاوة، الدورات والمعسكرات عن بُعد،
            والجلسات الصوتية عبر LiveKit في المراحل القادمة.
          </p>
        </Card>
      </div>
    </div>
  );
}
