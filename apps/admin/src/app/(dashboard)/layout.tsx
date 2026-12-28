import React from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { AppRole } from "@/lib/types/database.types";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();
  let userName = "مدير النظام (وضع التهيئة)";
  let userRole: AppRole = "super_admin";

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, role")
          .eq("id", user.id)
          .maybeSingle();
        if (profile) {
          userName = profile.full_name;
          userRole = profile.role;
        }
      }
    }
  }

  return (
    <AdminShell
      userName={userName}
      userRole={userRole}
      supabaseConnected={configured}
    >
      {children}
    </AdminShell>
  );
}
