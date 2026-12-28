export interface MutationResult {
  ok: boolean;
  message: string;
  errorCode?: string;
}

export interface RpcErrorLike {
  code?: string | null;
  message?: string | null;
}

/**
 * Translates database/RPC errors into safe, user-friendly Arabic messages
 * without exposing raw SQL internals to ordinary users.
 */
export function mapRpcErrorToArabic(
  error: RpcErrorLike,
  fallbackMessageAr: string,
): MutationResult {
  const code = error.code ?? undefined;

  switch (code) {
    case "42501":
      return {
        ok: false,
        errorCode: code,
        message: "غير مصرح لك بتنفيذ هذا الإجراء ضمن هذا النطاق أو القسم.",
      };
    case "28000":
      return {
        ok: false,
        errorCode: code,
        message: "انتهت الجلسة أو يتطلب الإجراء تسجيل دخول صالح.",
      };
    case "P0002":
      return {
        ok: false,
        errorCode: code,
        message: "العنصر المطلوب غير موجود أو تم حذفه.",
      };
    case "22023":
    case "23514":
      return {
        ok: false,
        errorCode: code,
        message: "القيم المدخلة لا تستوفي شروط التحقق المطلوبة. يرجى مراجعة الحقول.",
      };
    case "23505":
      return {
        ok: false,
        errorCode: code,
        message: "توجد بيانات مطابقة مسجلة مسبقاً.",
      };
    default:
      return {
        ok: false,
        errorCode: code,
        message: fallbackMessageAr,
      };
  }
}
