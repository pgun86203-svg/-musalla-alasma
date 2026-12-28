import React from "react";

export function LogoPlaceholder({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div
        aria-label="شعار مصلى الأسماء المؤقت"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#164b8a] to-[#0f3564] text-white shadow-sm ring-1 ring-blue-300/30"
      >
        <span className="text-lg font-bold tracking-tight">أ</span>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-base font-bold text-slate-900">مصلى الأسماء</div>
          <div className="text-xs text-slate-500">مقرأة آل أسماء • لوحة الإدارة</div>
        </div>
      )}
    </div>
  );
}
