"use server";

import { revalidatePath } from "next/cache";
import {
  resolveWeeklySessionUpdatePayload,
  weeklySessionSchema,
} from "@/lib/domain/weekly-program";
import { mapRpcErrorToArabic, type MutationResult } from "@/lib/domain/rpc-errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface WeeklyActionState {
  ok?: boolean;
  message?: string;
  errorCode?: string;
}

export async function createWeeklySessionAction(
  _prevState: WeeklyActionState,
  formData: FormData,
): Promise<WeeklyActionState> {
  const parsed = weeklySessionSchema.safeParse({
    programId: formData.get("programId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    dayOfWeek: formData.get("dayOfWeek"),
    startTime: formData.get("startTime") ?? "",
    endTime: formData.get("endTime") ?? "",
    timeLabelAr: formData.get("timeLabelAr") ?? "",
    location: formData.get("location") ?? "",
    displayOrder: formData.get("displayOrder") ?? 0,
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "بيانات الجلسة غير صالحة." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "اتصال Supabase غير مهيأ بعد." };
  }

  const { error } = await supabase.rpc("create_weekly_program_session", {
    p_program_id: parsed.data.programId,
    p_title: parsed.data.title,
    p_day_of_week: parsed.data.dayOfWeek,
    p_description: parsed.data.description || null,
    p_start_time: parsed.data.startTime || null,
    p_end_time: parsed.data.endTime || null,
    p_time_label_ar: parsed.data.timeLabelAr || null,
    p_location: parsed.data.location || null,
    p_display_order: parsed.data.displayOrder,
  });

  if (error) {
    return mapRpcErrorToArabic(error, "تعذّر إضافة الجلسة إلى البرنامج الأسبوعي.");
  }

  revalidatePath("/weekly-program");
  revalidatePath("/audit-logs");
  return { ok: true, message: "تمت إضافة الجلسة إلى البرنامج الأسبوعي بنجاح." };
}

export async function updateWeeklySessionAction(
  _prevState: WeeklyActionState,
  formData: FormData,
): Promise<MutationResult> {
  const sessionId = String(formData.get("sessionId") ?? "").trim();
  const programId = String(formData.get("programId") ?? "").trim();
  if (!sessionId || !programId) {
    return { ok: false, message: "معرّف الجلسة أو البرنامج غير صالح." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "اتصال Supabase غير مهيأ بعد." };
  }

  // Fetch existing session so omitted fields are never silently overwritten with null/0
  const { data: existing, error: fetchError } = await supabase
    .from("weekly_program_sessions")
    .select("start_time, end_time, time_label_ar, description, location, display_order")
    .eq("id", sessionId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, message: "تعذّر العثور على الجلسة المطلوب تعديلها." };
  }

  const merged = resolveWeeklySessionUpdatePayload(existing, {
    title: String(formData.get("title") ?? ""),
    dayOfWeek: Number(formData.get("dayOfWeek")),
    startTime: formData.has("startTime") ? String(formData.get("startTime") ?? "") : undefined,
    endTime: formData.has("endTime") ? String(formData.get("endTime") ?? "") : undefined,
    timeLabelAr: formData.has("timeLabelAr")
      ? String(formData.get("timeLabelAr") ?? "")
      : undefined,
    description: formData.has("description")
      ? String(formData.get("description") ?? "")
      : undefined,
    location: formData.has("location") ? String(formData.get("location") ?? "") : undefined,
    displayOrder: formData.has("displayOrder")
      ? Number(formData.get("displayOrder"))
      : undefined,
  });

  const parsed = weeklySessionSchema.safeParse({
    programId,
    title: merged.title,
    description: merged.description ?? "",
    dayOfWeek: merged.dayOfWeek,
    startTime: merged.startTime ?? "",
    endTime: merged.endTime ?? "",
    timeLabelAr: merged.timeLabelAr ?? "",
    location: merged.location ?? "",
    displayOrder: merged.displayOrder,
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "بيانات الجلسة غير صالحة." };
  }

  const { error } = await supabase.rpc("update_weekly_program_session", {
    p_session_id: sessionId,
    p_title: parsed.data.title,
    p_day_of_week: parsed.data.dayOfWeek,
    p_description: parsed.data.description || null,
    p_start_time: parsed.data.startTime || null,
    p_end_time: parsed.data.endTime || null,
    p_time_label_ar: parsed.data.timeLabelAr || null,
    p_location: parsed.data.location || null,
    p_display_order: parsed.data.displayOrder,
  });

  if (error) {
    return mapRpcErrorToArabic(error, "تعذّر حفظ تعديلات الجلسة.");
  }

  revalidatePath("/weekly-program");
  revalidatePath("/audit-logs");
  return { ok: true, message: "تم تحديث الجلسة بنجاح." };
}

export async function toggleWeeklySessionActiveAction(
  _prevState: WeeklyActionState,
  formData: FormData,
): Promise<MutationResult> {
  const sessionId = String(formData.get("sessionId") ?? "").trim();
  const nextActive = formData.get("isActive") === "true";
  if (!sessionId) {
    return { ok: false, message: "معرّف الجلسة غير صالح." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "اتصال Supabase غير مهيأ بعد." };
  }

  const { error } = await supabase.rpc("set_weekly_session_active", {
    p_session_id: sessionId,
    p_is_active: nextActive,
  });

  if (error) {
    return mapRpcErrorToArabic(error, "تعذّر تحديث حالة الجلسة.");
  }

  revalidatePath("/weekly-program");
  revalidatePath("/audit-logs");
  return {
    ok: true,
    message: nextActive ? "تمت إعادة تفعيل الجلسة بنجاح." : "تم تعطيل الجلسة بنجاح.",
  };
}

export async function reorderWeeklySessionsAction(
  _prevState: WeeklyActionState,
  formData: FormData,
): Promise<MutationResult> {
  const programId = String(formData.get("programId") ?? "").trim();
  const orderedIdsRaw = String(formData.get("orderedSessionIds") ?? "").trim();
  if (!programId || !orderedIdsRaw) {
    return { ok: false, message: "بيانات إعادة الترتيب غير صالحة." };
  }

  const orderedIds = orderedIdsRaw.split(",").filter(Boolean);
  if (orderedIds.length === 0) {
    return { ok: false, message: "لا توجد جلسات لإعادة ترتيبها." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "اتصال Supabase غير مهيأ بعد." };
  }

  const { error } = await supabase.rpc("reorder_weekly_program_sessions", {
    p_program_id: programId,
    p_session_ids: orderedIds,
  });

  if (error) {
    return mapRpcErrorToArabic(error, "تعذّر إعادة ترتيب الجلسات.");
  }

  revalidatePath("/weekly-program");
  revalidatePath("/audit-logs");
  return { ok: true, message: "تم تحديث ترتيب الجلسات بنجاح." };
}
