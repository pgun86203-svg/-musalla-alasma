"use server";

import { revalidatePath } from "next/cache";
import {
  ACTIVITY_MEDIA_POLICY,
  activityFormSchema,
  buildActivityMediaPath,
  resolveActivityUpdateDates,
  validateActivityImageFile,
} from "@/lib/domain/activities";
import { mapRpcErrorToArabic, type MutationResult } from "@/lib/domain/rpc-errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  ActivityPublicationStatus,
  ActivityRegistrationStatus,
} from "@/lib/types/database.types";

export interface ActivityActionState {
  ok?: boolean;
  message?: string;
  errorCode?: string;
}

async function uploadActivityImageIfProvided(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  departmentId: string,
  file: File | null,
  activityId?: string | null,
): Promise<{ path: string | null; error?: string }> {
  if (!file || file.size === 0) {
    return { path: null };
  }

  const check = validateActivityImageFile({ size: file.size, type: file.type });
  if (!check.ok) {
    return { path: null, error: check.messageAr };
  }

  const ext =
    file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const objectPath = buildActivityMediaPath({
    departmentId,
    activityId,
    fileId: crypto.randomUUID(),
    extension: ext,
  });

  const { error } = await supabase.storage
    .from(ACTIVITY_MEDIA_POLICY.BUCKET)
    .upload(objectPath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    return {
      path: null,
      error: "تعذّر رفع صورة النشاط. تحقق من الصلاحية ونوع وحجم الملف.",
    };
  }

  return { path: objectPath };
}

export async function createActivityAction(
  _prevState: ActivityActionState,
  formData: FormData,
): Promise<ActivityActionState> {
  const parsed = activityFormSchema.safeParse({
    departmentId: formData.get("departmentId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
    location: formData.get("location") ?? "",
    publicationStatus: formData.get("publicationStatus") ?? "draft",
    registrationStatus: formData.get("registrationStatus") ?? "not_applicable",
    registrationCapacity: formData.get("registrationCapacity") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "بيانات النشاط غير صالحة." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "اتصال Supabase غير مهيأ بعد." };
  }

  const imageFile = formData.get("image") as File | null;
  const upload = await uploadActivityImageIfProvided(
    supabase,
    parsed.data.departmentId,
    imageFile,
    null,
  );
  if (upload.error) {
    return { ok: false, message: upload.error };
  }

  const { error } = await supabase.rpc("create_activity", {
    p_department_id: parsed.data.departmentId,
    p_title: parsed.data.title,
    p_description: parsed.data.description,
    p_image_path: upload.path,
    p_starts_at: parsed.data.startsAt ? new Date(parsed.data.startsAt).toISOString() : null,
    p_ends_at: parsed.data.endsAt ? new Date(parsed.data.endsAt).toISOString() : null,
    p_location: parsed.data.location || null,
    p_publication_status: parsed.data.publicationStatus,
    p_registration_status: parsed.data.registrationStatus,
    p_registration_capacity:
      typeof parsed.data.registrationCapacity === "number"
        ? parsed.data.registrationCapacity
        : null,
  });

  if (error) {
    return mapRpcErrorToArabic(error, "تعذّر إنشاء النشاط. يرجى المحاولة مرة أخرى.");
  }

  revalidatePath("/activities");
  revalidatePath("/audit-logs");
  return { ok: true, message: "تم إنشاء النشاط وتوثيقه بنجاح." };
}

export async function updateActivityAction(
  _prevState: ActivityActionState,
  formData: FormData,
): Promise<MutationResult> {
  const activityId = String(formData.get("activityId") ?? "").trim();
  const departmentId = String(formData.get("departmentId") ?? "").trim();
  if (!activityId || !departmentId) {
    return { ok: false, message: "معرّف النشاط أو القسم غير صالح." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "اتصال Supabase غير مهيأ بعد." };
  }

  // Fetch existing activity to preserve dates/fields if omitted
  const { data: existing, error: fetchError } = await supabase
    .from("activities")
    .select("starts_at, ends_at, department_id")
    .eq("id", activityId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, message: "تعذّر العثور على النشاط المطلوب تعديله." };
  }

  const rawStartsAt = formData.has("startsAt") ? String(formData.get("startsAt") ?? "") : undefined;
  const rawEndsAt = formData.has("endsAt") ? String(formData.get("endsAt") ?? "") : undefined;
  const clearStartsAt = formData.get("clearStartsAt") === "on" || formData.get("clearStartsAt") === "true";
  const clearEndsAt = formData.get("clearEndsAt") === "on" || formData.get("clearEndsAt") === "true";

  const resolvedDates = resolveActivityUpdateDates({
    existingStartsAt: existing.starts_at,
    existingEndsAt: existing.ends_at,
    submittedStartsAt: rawStartsAt,
    submittedEndsAt: rawEndsAt,
    clearStartsAt,
    clearEndsAt,
  });

  const parsed = activityFormSchema.safeParse({
    departmentId: existing.department_id,
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    startsAt: resolvedDates.startsAt ?? "",
    endsAt: resolvedDates.endsAt ?? "",
    location: formData.get("location") ?? "",
    publicationStatus: "draft",
    registrationStatus: "not_applicable",
    registrationCapacity: formData.get("registrationCapacity") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "بيانات التعديل غير صالحة." };
  }

  const imageFile = formData.get("image") as File | null;
  const upload = await uploadActivityImageIfProvided(
    supabase,
    existing.department_id,
    imageFile,
    activityId,
  );
  if (upload.error) {
    return { ok: false, message: upload.error };
  }

  const { error } = await supabase.rpc("update_activity", {
    p_activity_id: activityId,
    p_title: parsed.data.title,
    p_description: parsed.data.description,
    p_image_path: upload.path,
    p_starts_at: resolvedDates.startsAt,
    p_ends_at: resolvedDates.endsAt,
    p_location: parsed.data.location || null,
    p_registration_capacity:
      typeof parsed.data.registrationCapacity === "number"
        ? parsed.data.registrationCapacity
        : null,
  });

  if (error) {
    return mapRpcErrorToArabic(error, "تعذّر حفظ تعديلات النشاط.");
  }

  revalidatePath("/activities");
  revalidatePath("/audit-logs");
  return { ok: true, message: "تم تحديث بيانات النشاط بنجاح." };
}

export async function setActivityPublicationStatusAction(
  _prevState: ActivityActionState,
  formData: FormData,
): Promise<MutationResult> {
  const activityId = String(formData.get("activityId") ?? "").trim();
  const status = String(formData.get("publicationStatus") ?? "") as ActivityPublicationStatus;
  if (!activityId || !["draft", "published", "archived"].includes(status)) {
    return { ok: false, message: "حالة النشر المطلوبة غير صالحة." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "اتصال Supabase غير مهيأ بعد." };
  }

  const { error } = await supabase.rpc("set_activity_publication_status", {
    p_activity_id: activityId,
    p_publication_status: status,
  });

  if (error) {
    return mapRpcErrorToArabic(error, "تعذّر تحديث حالة النشر.");
  }

  revalidatePath("/activities");
  revalidatePath("/audit-logs");
  return { ok: true, message: "تم تحديث حالة النشر بنجاح." };
}

export async function setActivityRegistrationStatusAction(
  _prevState: ActivityActionState,
  formData: FormData,
): Promise<MutationResult> {
  const activityId = String(formData.get("activityId") ?? "").trim();
  const status = String(formData.get("registrationStatus") ?? "") as ActivityRegistrationStatus;
  if (!activityId || !["open", "closed", "not_applicable"].includes(status)) {
    return { ok: false, message: "حالة التسجيل المطلوبة غير صالحة." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "اتصال Supabase غير مهيأ بعد." };
  }

  const { error } = await supabase.rpc("set_activity_registration_status", {
    p_activity_id: activityId,
    p_registration_status: status,
  });

  if (error) {
    return mapRpcErrorToArabic(error, "تعذّر تحديث حالة التسجيل.");
  }

  revalidatePath("/activities");
  revalidatePath("/audit-logs");
  return { ok: true, message: "تم تحديث حالة التسجيل بنجاح." };
}
