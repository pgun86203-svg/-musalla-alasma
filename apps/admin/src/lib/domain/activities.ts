import { z } from "zod";
import type {
  Activity,
  ActivityPublicationStatus,
  ActivityRegistrationStatus,
} from "@/lib/types/database.types";

export const PUBLICATION_STATUS_LABELS_AR: Record<ActivityPublicationStatus, string> = {
  draft: "مسودة",
  published: "منشور",
  archived: "مؤرشف",
};

export const REGISTRATION_STATUS_LABELS_AR: Record<ActivityRegistrationStatus, string> = {
  open: "التسجيل مفتوح",
  closed: "التسجيل مغلق",
  not_applicable: "بدون تسجيل",
};

export const ACTIVITY_MEDIA_POLICY = {
  BUCKET: "activity-media",
  MAX_SIZE_BYTES: 5 * 1024 * 1024, // 5 MiB
  ALLOWED_MIME_TYPES: ["image/jpeg", "image/png", "image/webp"] as const,
} as const;

export function validateActivityImageFile(file: {
  size: number;
  type: string;
}): { ok: true } | { ok: false; messageAr: string } {
  if (
    !ACTIVITY_MEDIA_POLICY.ALLOWED_MIME_TYPES.includes(
      file.type as (typeof ACTIVITY_MEDIA_POLICY.ALLOWED_MIME_TYPES)[number],
    )
  ) {
    return {
      ok: false,
      messageAr: "نوع الصورة غير مدعوم. الأنواع المسموحة: JPG و PNG و WEBP فقط.",
    };
  }
  if (file.size <= 0 || file.size > ACTIVITY_MEDIA_POLICY.MAX_SIZE_BYTES) {
    return {
      ok: false,
      messageAr: "حجم الصورة يجب ألا يتجاوز 5 ميغابايت.",
    };
  }
  return { ok: true };
}

export const activityFormSchema = z
  .object({
    departmentId: z.string().uuid("معرّف القسم غير صالح."),
    title: z
      .string()
      .trim()
      .min(3, "عنوان النشاط يجب أن يتكون من 3 أحرف على الأقل.")
      .max(200, "عنوان النشاط طويل جداً."),
    description: z.string().trim().max(4000, "الوصف طويل جداً.").default(""),
    startsAt: z.string().trim().optional().or(z.literal("")),
    endsAt: z.string().trim().optional().or(z.literal("")),
    location: z.string().trim().max(200).optional().or(z.literal("")),
    publicationStatus: z.enum(["draft", "published", "archived"]).default("draft"),
    registrationStatus: z.enum(["open", "closed", "not_applicable"]).default("not_applicable"),
    registrationCapacity: z
      .union([z.coerce.number().int().positive("السعة يجب أن تكون رقماً موجباً."), z.literal("")])
      .optional(),
  })
  .refine(
    (data) => {
      if (data.startsAt && data.endsAt) {
        return new Date(data.endsAt).getTime() >= new Date(data.startsAt).getTime();
      }
      return true;
    },
    {
      message: "تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية أو مساوياً له.",
      path: ["endsAt"],
    },
  );

/**
 * Pure helper mirroring RLS visibility for ordinary participants:
 * Only published, non-archived activities are visible.
 */
export function filterParticipantVisibleActivities(activities: readonly Activity[]): Activity[] {
  return activities.filter(
    (a) => a.publication_status === "published" && a.is_archived === false,
  );
}

/**
 * Splits published activities into dated upcoming/scheduled vs. undated future activities.
 */
export function partitionPublishedActivities(activities: readonly Activity[]): {
  dated: Activity[];
  undated: Activity[];
} {
  const visible = filterParticipantVisibleActivities(activities);
  const dated = visible
    .filter((a) => a.starts_at !== null)
    .sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""));
  const undated = visible.filter((a) => a.starts_at === null);
  return { dated, undated };
}

/**
 * Builds a validated storage object path for activity-media:
 * - For an existing activity: `{departmentId}/{activityId}/{fileId}.{ext}` (supports activity-specific supervisors)
 * - Before activity creation: `{departmentId}/{fileId}.{ext}`
 */
export function buildActivityMediaPath(params: {
  departmentId: string;
  activityId?: string | null;
  fileId: string;
  extension: "jpg" | "png" | "webp";
}): string {
  if (params.activityId && params.activityId.trim().length > 0) {
    return `${params.departmentId}/${params.activityId}/${params.fileId}.${params.extension}`;
  }
  return `${params.departmentId}/${params.fileId}.${params.extension}`;
}

export interface ActivityDateUpdateInput {
  existingStartsAt: string | null;
  existingEndsAt: string | null;
  submittedStartsAt?: string | null;
  submittedEndsAt?: string | null;
  clearStartsAt?: boolean;
  clearEndsAt?: boolean;
}

/**
 * Resolves starts_at and ends_at for activity updates so that:
 * - Omitted/blank fields preserve existing database values (preventing silent data loss).
 * - Clearing a date requires an explicit `clearStartsAt` / `clearEndsAt` flag.
 */
export function resolveActivityUpdateDates(input: ActivityDateUpdateInput): {
  startsAt: string | null;
  endsAt: string | null;
} {
  const startsAt = input.clearStartsAt
    ? null
    : input.submittedStartsAt && input.submittedStartsAt.trim().length > 0
      ? new Date(input.submittedStartsAt).toISOString()
      : input.existingStartsAt;

  const endsAt = input.clearEndsAt
    ? null
    : input.submittedEndsAt && input.submittedEndsAt.trim().length > 0
      ? new Date(input.submittedEndsAt).toISOString()
      : input.existingEndsAt;

  return { startsAt, endsAt };
}

export function toDateTimeLocalValue(isoString: string | null): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  // Format as YYYY-MM-DDTHH:MM for <input type="datetime-local">
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
