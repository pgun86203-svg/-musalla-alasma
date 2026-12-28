"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Megaphone,
  UserCheck,
  Users,
  Briefcase,
  ShieldCheck,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { LogoPlaceholder } from "@/components/ui/logo-placeholder";
import { Badge } from "@/components/ui/primitives";
import { ROLE_LABELS_AR } from "@/lib/domain/auth";
import type { AppRole } from "@/lib/types/database.types";
import { signOutAction } from "@/actions/auth";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/activities", label: "الأنشطة والإعلانات", icon: Megaphone },
  { href: "/weekly-program", label: "البرنامج الأسبوعي", icon: CalendarDays },
  { href: "/approvals", label: "اعتماد الحسابات", icon: UserCheck },
  { href: "/users", label: "المستخدمون والأدوار", icon: Users },
  { href: "/assignments", label: "تعيينات المعلمين", icon: Briefcase },
  { href: "/audit-logs", label: "سجل التدقيق", icon: ShieldCheck },
];

export function AdminShell({
  children,
  userName,
  userRole,
  supabaseConnected,
}: {
  children: React.ReactNode;
  userName: string;
  userRole: AppRole;
  supabaseConnected: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="border-b border-slate-200/80 px-5 py-5">
          <LogoPlaceholder />
        </div>
        <nav className="space-y-1 p-3" aria-label="القائمة الرئيسية">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#164b8a] text-white shadow-xs"
                    : "text-slate-700 hover:bg-blue-50/70 hover:text-[#164b8a]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200/80 p-4">
        <div className="mb-3 rounded-xl bg-slate-50 p-3">
          <div className="truncate text-sm font-semibold text-slate-900">{userName}</div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <Badge variant="blue">{ROLE_LABELS_AR[userRole]}</Badge>
            <span
              className={`h-2 w-2 rounded-full ${
                supabaseConnected ? "bg-emerald-500" : "bg-amber-400"
              }`}
              title={supabaseConnected ? "متصل بـ Supabase" : "بانتظار إعداد Supabase"}
            />
          </div>
        </div>
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            <span>تسجيل الخروج</span>
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f6f8fc]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 border-l border-slate-200/80 bg-white lg:block">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 left-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="إغلاق القائمة"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 py-3.5 backdrop-blur-xs lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="فتح القائمة"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                منصة مصلى الأسماء
              </h1>
              <p className="text-xs text-slate-500">
                المرحلة الأولى — التأسيس وإدارة الحسابات والصلاحيات
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={supabaseConnected ? "emerald" : "amber"}>
              {supabaseConnected ? "متصل بالخادم" : "وضع التهيئة المحلية"}
            </Badge>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
