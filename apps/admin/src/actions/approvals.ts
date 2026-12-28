"use server";

import { revalidatePath } from "next/cache";
import { reviewAccountSchema } from "@/lib/domain/validation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface ReviewActionResult {
  ok: boolean;
  message: string;
}

export async function reviewAccountAction(
  formData: FormData,
): Promise<ReviewActionResult> {
  const parsed = reviewAccountSchema.safeParse({
    targetUserId: formData.get("targetUserId"),
    decision: formData.get("decision"),
    reason: formData.get("reason") || undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "بيانات القرار غير صالحة.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "اتصال Supabase غير مهيأ." };
  }

  const { error } = await supabase.rpc("review_user_account", {
    p_target_user_id: parsed.data.targetUserId,
    p_decision: parsed.data.decision,
    p_reason: parsed.data.reason ?? null,
  });

  if (error) {
    return {
      ok: false,
      message:
        error.code === "42501"
          ? "غير مصرح لك بتنفيذ هذا الإجراء أو لا يمكنك تعديل حسابك بنفسك."
          : `تعذّر تنفيذ القرار: ${error.message}`,
    };
  }

  revalidatePath("/approvals");
  revalidatePath("/users");
  revalidatePath("/audit-logs");
  revalidatePath("/dashboard");

  return { ok: true, message: "تم تحديث حالة الحساب وتوثيق القرار بنجاح." };
}
