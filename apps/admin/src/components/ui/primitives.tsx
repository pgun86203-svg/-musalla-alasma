import React from "react";

type BadgeVariant = "blue" | "emerald" | "amber" | "rose" | "slate";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  blue: "bg-blue-50 text-blue-800 ring-blue-200",
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  rose: "bg-rose-50 text-rose-800 ring-rose-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
};

export function Badge({
  children,
  variant = "slate",
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${VARIANT_CLASSES[variant]}`}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs ${className}`}
    >
      {children}
    </div>
  );
}

export function StatusAlert({
  type,
  title,
  message,
}: {
  type: "info" | "warning" | "error" | "success";
  title?: string;
  message: string;
}) {
  const styles = {
    info: "border-blue-200 bg-blue-50/70 text-blue-900",
    warning: "border-amber-200 bg-amber-50/70 text-amber-900",
    error: "border-rose-200 bg-rose-50/70 text-rose-900",
    success: "border-emerald-200 bg-emerald-50/70 text-emerald-900",
  };

  return (
    <div className={`rounded-xl border p-4 text-sm leading-relaxed ${styles[type]}`}>
      {title && <div className="mb-1 font-semibold">{title}</div>}
      <div>{message}</div>
    </div>
  );
}
