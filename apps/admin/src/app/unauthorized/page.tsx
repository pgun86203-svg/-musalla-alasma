import Link from "next/link";
import { LogoPlaceholder } from "@/components/ui/logo-placeholder";
import { Card, StatusAlert } from "@/components/ui/primitives";
import { signOutAction } from "@/actions/auth";

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f8fc] p-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex justify-center">
          <LogoPlaceholder />
        </div>
        <Card className="space-y-4">
          <h1 className="text-xl font-bold text-slate-900">صلاحية غير كافية</h1>
          <StatusAlert
            type="warning"
            message="هذا الحساب مخصص للمشاركين عبر تطبيق الهاتف ولا يملك صلاحية الوصول إلى لوحة التحكم الإدارية."
          />
          <div className="flex items-center justify-between pt-2">
            <Link
              href="/login"
              className="text-sm font-medium text-[#164b8a] hover:underline"
            >
              تسجيل الدخول بحساب آخر
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                تسجيل الخروج
              </button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
