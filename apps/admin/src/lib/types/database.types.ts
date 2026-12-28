// Generated-style strict TypeScript types mirroring supabase/migrations Phase 1 schema.
// Regenerate via `npx supabase gen types typescript --local > apps/admin/src/lib/types/database.types.ts`

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AccountStatus =
  | "pending"
  | "active"
  | "rejected"
  | "suspended"
  | "deactivated";

export type AppRole =
  | "participant"
  | "teacher"
  | "supervisor"
  | "department_manager"
  | "super_admin";

export type DepartmentCode = "in_person" | "online_quran";

export type AssignmentStatus = "active" | "ended" | "suspended";

export type AssignmentTargetType =
  | "department"
  | "activity"
  | "online_class"
  | "course"
  | "camp"
  | "sird_season";

export type ApprovalDecision =
  | "approved"
  | "rejected"
  | "suspended"
  | "reactivated"
  | "deactivated";

export type ActivityPublicationStatus = "draft" | "published" | "archived";

export type ActivityRegistrationStatus = "open" | "closed" | "not_applicable";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      departments: {
        Row: {
          id: string;
          code: DepartmentCode;
          name_ar: string;
          description_ar: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: DepartmentCode;
          name_ar: string;
          description_ar?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: DepartmentCode;
          name_ar?: string;
          description_ar?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      app_settings: {
        Row: {
          key: string;
          value: Json;
          description_ar: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          key: string;
          value: Json;
          description_ar?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          key?: string;
          value?: Json;
          description_ar?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          phone: string;
          phone_verified_at: string | null;
          avatar_url: string | null;
          role: AppRole;
          account_status: AccountStatus;
          preferred_department_id: string | null;
          rejection_reason: string | null;
          status_changed_at: string | null;
          status_changed_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          phone: string;
          phone_verified_at?: string | null;
          avatar_url?: string | null;
          role?: AppRole;
          account_status?: AccountStatus;
          preferred_department_id?: string | null;
          rejection_reason?: string | null;
          status_changed_at?: string | null;
          status_changed_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          avatar_url?: string | null;
          preferred_department_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      account_approval_history: {
        Row: {
          id: string;
          user_id: string;
          previous_status: AccountStatus;
          new_status: AccountStatus;
          decision: ApprovalDecision;
          reason: string | null;
          decided_by: string;
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      staff_assignments: {
        Row: {
          id: string;
          user_id: string;
          department_id: string;
          target_type: AssignmentTargetType;
          target_id: string | null;
          granted_permissions: string[];
          starts_at: string;
          ends_at: string | null;
          status: AssignmentStatus;
          notes: string | null;
          assigned_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          old_values: Json | null;
          new_values: Json | null;
          metadata: Json;
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      activities: {
        Row: {
          id: string;
          department_id: string;
          title: string;
          description: string;
          image_path: string | null;
          starts_at: string | null;
          ends_at: string | null;
          location: string | null;
          publication_status: ActivityPublicationStatus;
          registration_status: ActivityRegistrationStatus;
          registration_capacity: number | null;
          is_archived: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      weekly_programs: {
        Row: {
          id: string;
          department_id: string;
          title: string;
          description: string | null;
          timezone: string;
          is_active: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      weekly_program_sessions: {
        Row: {
          id: string;
          program_id: string;
          department_id: string;
          title: string;
          description: string | null;
          day_of_week: number;
          start_time: string | null;
          end_time: string | null;
          time_label_ar: string | null;
          location: string | null;
          is_active: boolean;
          display_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      review_user_account: {
        Args: {
          p_target_user_id: string;
          p_decision: ApprovalDecision;
          p_reason?: string | null;
        };
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      change_user_role: {
        Args: {
          p_target_user_id: string;
          p_new_role: AppRole;
          p_reason?: string | null;
        };
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      create_staff_assignment: {
        Args: {
          p_user_id: string;
          p_department_id: string;
          p_target_type?: AssignmentTargetType;
          p_target_id?: string | null;
          p_granted_permissions?: string[];
          p_starts_at?: string;
          p_ends_at?: string | null;
          p_notes?: string | null;
        };
        Returns: Database["public"]["Tables"]["staff_assignments"]["Row"];
      };
      end_staff_assignment: {
        Args: {
          p_assignment_id: string;
          p_reason?: string | null;
        };
        Returns: Database["public"]["Tables"]["staff_assignments"]["Row"];
      };
      update_app_setting: {
        Args: {
          p_key: string;
          p_value: Json;
        };
        Returns: Database["public"]["Tables"]["app_settings"]["Row"];
      };
      can_approve_accounts: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      create_activity: {
        Args: {
          p_department_id: string;
          p_title: string;
          p_description?: string;
          p_image_path?: string | null;
          p_starts_at?: string | null;
          p_ends_at?: string | null;
          p_location?: string | null;
          p_publication_status?: ActivityPublicationStatus;
          p_registration_status?: ActivityRegistrationStatus;
          p_registration_capacity?: number | null;
        };
        Returns: Database["public"]["Tables"]["activities"]["Row"];
      };
      update_activity: {
        Args: {
          p_activity_id: string;
          p_title: string;
          p_description?: string;
          p_image_path?: string | null;
          p_starts_at?: string | null;
          p_ends_at?: string | null;
          p_location?: string | null;
          p_registration_capacity?: number | null;
        };
        Returns: Database["public"]["Tables"]["activities"]["Row"];
      };
      set_activity_publication_status: {
        Args: {
          p_activity_id: string;
          p_publication_status: ActivityPublicationStatus;
        };
        Returns: Database["public"]["Tables"]["activities"]["Row"];
      };
      set_activity_registration_status: {
        Args: {
          p_activity_id: string;
          p_registration_status: ActivityRegistrationStatus;
        };
        Returns: Database["public"]["Tables"]["activities"]["Row"];
      };
      create_weekly_program_session: {
        Args: {
          p_program_id: string;
          p_title: string;
          p_day_of_week: number;
          p_description?: string | null;
          p_start_time?: string | null;
          p_end_time?: string | null;
          p_time_label_ar?: string | null;
          p_location?: string | null;
          p_display_order?: number;
        };
        Returns: Database["public"]["Tables"]["weekly_program_sessions"]["Row"];
      };
      update_weekly_program_session: {
        Args: {
          p_session_id: string;
          p_title: string;
          p_day_of_week: number;
          p_description?: string | null;
          p_start_time?: string | null;
          p_end_time?: string | null;
          p_time_label_ar?: string | null;
          p_location?: string | null;
          p_display_order?: number | null;
        };
        Returns: Database["public"]["Tables"]["weekly_program_sessions"]["Row"];
      };
      set_weekly_session_active: {
        Args: {
          p_session_id: string;
          p_is_active: boolean;
        };
        Returns: Database["public"]["Tables"]["weekly_program_sessions"]["Row"];
      };
      reorder_weekly_program_sessions: {
        Args: {
          p_program_id: string;
          p_session_ids: string[];
        };
        Returns: undefined;
      };
    };
    Enums: {
      account_status: AccountStatus;
      app_role: AppRole;
      department_code: DepartmentCode;
      assignment_status: AssignmentStatus;
      assignment_target_type: AssignmentTargetType;
      approval_decision: ApprovalDecision;
      activity_publication_status: ActivityPublicationStatus;
      activity_registration_status: ActivityRegistrationStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Department = Database["public"]["Tables"]["departments"]["Row"];
export type StaffAssignment = Database["public"]["Tables"]["staff_assignments"]["Row"];
export type AuditLog = Database["public"]["Tables"]["audit_logs"]["Row"];
export type AccountApprovalRecord = Database["public"]["Tables"]["account_approval_history"]["Row"];
export type Activity = Database["public"]["Tables"]["activities"]["Row"];
export type WeeklyProgram = Database["public"]["Tables"]["weekly_programs"]["Row"];
export type WeeklyProgramSession = Database["public"]["Tables"]["weekly_program_sessions"]["Row"];
