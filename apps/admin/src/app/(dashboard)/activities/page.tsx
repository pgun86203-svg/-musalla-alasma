import { Card, Badge, StatusAlert } from "@/components/ui/primitives";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  PUBLICATION_STATUS_LABELS_AR,
  REGISTRATION_STATUS_LABELS_AR,
} from "@/lib/domain/activities";
import { CreateActivityForm } from "@/components/activities/create-activity-form";
import {
  ActivityStatusControls,
  EditActivityForm,
} from "@/components/activities/activity-controls";
import type {
  Activity,
  ActivityPublicationStatus,
  ActivityRegistrationStatus,
  Department,
} from "@/lib/types/database.types";

const PUB_BADGE: Record<ActivityPublicationStatus, "amber" | "emerald" | "slate"> = {
  draft: "amber",
  published: "emerald",
  archived: "slate",
};

const REG_BADGE: Record<ActivityRegistrationStatus, "blue" | "rose" | "slate"> = {
  open: "blue",
  closed: "rose",
  not_applicable: "slate",
};

export default async function ActivitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; pub?: string; reg?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const pubFilter = params.pub ?? "all";
  const regFilter = params.reg ?? "all";

  const configured = isSupabaseConfigured();
  let activities: Activity[] = [];
  let departments: Department[] = [];

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const [deptRes, actRes] = await Promise.all([
        supabase.from("departments").select("*").eq("is_active", true).order("code"),
        (() => {
          let query = supabase
            .from("activities")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(100);
          if (pubFilter !== "all" && ["draft", "published", "archived"].includes(pubFilter)) {
            query = query.eq("publication_status", pubFilter as ActivityPublicationStatus);
          }
          if (
            regFilter !== "all" &&
            ["open", "closed", "not_applicable"].includes(regFilter)
          ) {
            query = query.eq("registration_status", regFilter as ActivityRegistrationStatus);
          }
          if (q) {
            query = query.ilike("title", `%${q}%`);
          }
          return query;
        })(),
      ]);

      departments = deptRes.data ?? [];
      activities = actRes.data ?? [];
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">إدارة الأنشطة والإعلانات</h2>
        <p className="mt-1 text-sm text-slate-600">
          إنشاء وتعديل ونشر وأرشفة أنشطة القسم الحضوري. حالة النشر وحالة التسجيل مستقلتان
          تماماً، ويمكن نشر أنشطة مستقبلية دون تاريخ مؤكد.
        </p>
      </div>

      {!configured && (
        <StatusAlert
          type="info"
          message="قم بتهيئة متغيرات Supabase في apps/admin/.env.local لإدارة الأنشطة الحقيقية ورفع صورها."
        />
      )}

      <Card>
        <h3 className="mb-4 text-base font-bold text-slate-900">إضافة نشاط أو إعلان جديد</h3>
        <CreateActivityForm departments={departments} />
      </Card>

      {/* Search & Filter bar */}
      <Card>
        <form method="GET" className="grid gap-3 md:grid-cols-4">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="ابحث بعنوان النشاط..."
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          />
          <select
            name="pub"
            defaultValue={pubFilter}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          >
            <option value="all">كل حالات النشر</option>
            <option value="draft">مسودة</option>
            <option value="published">منشور</option>
            <option value="archived">مؤرشف</option>
          </select>
          <select
            name="reg"
            defaultValue={regFilter}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#164b8a]"
          >
            <option value="all">كل حالات التسجيل</option>
            <option value="open">التسجيل مفتوح</option>
            <option value="closed">التسجيل مغلق</option>
            <option value="not_applicable">بدون تسجيل</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            تصفية النتائج
          </button>
        </form>
      </Card>

      {/* Activities List */}
      <Card>
        {activities.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            لا توجد أنشطة مطابقة لمعايير التصفية الحالية.
          </div>
        ) : (
          <div className="space-y-4">
            {activities.map((activity) => (
              <div
                key={activity.id}
                className="rounded-xl border border-slate-200/80 p-4 transition hover:border-blue-200"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-slate-900">{activity.title}</h4>
                      <Badge variant={PUB_BADGE[activity.publication_status]}>
                        {PUBLICATION_STATUS_LABELS_AR[activity.publication_status]}
                      </Badge>
                      <Badge variant={REG_BADGE[activity.registration_status]}>
                        {REGISTRATION_STATUS_LABELS_AR[activity.registration_status]}
                      </Badge>
                    </div>
                    {activity.description && (
                      <p className="text-sm text-slate-600">{activity.description}</p>
                    )}
                    <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-500">
                      <span>
                        التاريخ:{" "}
                        {activity.starts_at
                          ? new Date(activity.starts_at).toLocaleString("ar-DZ", {
                              timeZone: "Africa/Algiers",
                            })
                          : "قريباً (لم يُحدد بعد)"}
                      </span>
                      {activity.location && <span>المكان: {activity.location}</span>}
                      {activity.registration_capacity && (
                        <span>السعة: {activity.registration_capacity}</span>
                      )}
                    </div>
                  </div>

                  {/* Independent publication & registration status controls */}
                  <ActivityStatusControls activity={activity} />
                </div>

                {/* Collapsible quick edit form preserving all fields */}
                <details className="mt-3 border-t border-slate-100 pt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-[#164b8a]">
                    تعديل بيانات النشاط أو استبدال الصورة
                  </summary>
                  <EditActivityForm activity={activity} />
                </details>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
