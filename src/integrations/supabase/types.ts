export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      gym_settings: {
        Row: {
          address: string
          currency: string
          gym_instagram: string | null
          gym_name: string
          id: boolean
          overdue_grace_days: number
          owner_instagram: string | null
          owner_name: string | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          currency?: string
          gym_instagram?: string | null
          gym_name: string
          id?: boolean
          overdue_grace_days?: number
          owner_instagram?: string | null
          owner_name?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          address?: string
          currency?: string
          gym_instagram?: string | null
          gym_name?: string
          id?: boolean
          overdue_grace_days?: number
          owner_instagram?: string | null
          owner_name?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      members: {
        Row: {
          address: string | null
          age: number | null
          archived_at: string | null
          created_at: string
          created_by: string | null
          email: string | null
          emergency_contact: string | null
          full_name: string
          gender: Database["public"]["Enums"]["member_gender"]
          id: string
          is_archived: boolean
          joining_date: string
          member_code: string
          mobile: string
          notes: string | null
          updated_at: string
          whatsapp_consent: boolean
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          age?: number | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          emergency_contact?: string | null
          full_name: string
          gender: Database["public"]["Enums"]["member_gender"]
          id?: string
          is_archived?: boolean
          joining_date?: string
          member_code?: string
          mobile: string
          notes?: string | null
          updated_at?: string
          whatsapp_consent?: boolean
        }
        Update: {
          address?: string | null
          age?: number | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          emergency_contact?: string | null
          full_name?: string
          gender?: Database["public"]["Enums"]["member_gender"]
          id?: string
          is_archived?: boolean
          joining_date?: string
          member_code?: string
          mobile?: string
          notes?: string | null
          updated_at?: string
          whatsapp_consent?: boolean
        }
        Relationships: []
      }
      membership_plans: {
        Row: {
          created_at: string
          duration_months: number
          id: string
          is_active: boolean
          name: string
          price_men: number
          price_women: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_months: number
          id?: string
          is_active?: boolean
          name: string
          price_men: number
          price_women: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_months?: number
          id?: string
          is_active?: boolean
          name?: string
          price_men?: number
          price_women?: number
          updated_at?: string
        }
        Relationships: []
      }
      memberships: {
        Row: {
          created_at: string
          created_by: string | null
          discount: number
          duration_months: number
          end_date: string
          final_amount: number | null
          id: string
          member_id: string
          original_price: number
          plan_id: string | null
          plan_name: string
          renewed_from: string | null
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          discount?: number
          duration_months: number
          end_date: string
          final_amount?: never
          id?: string
          member_id: string
          original_price: number
          plan_id?: string | null
          plan_name: string
          renewed_from?: string | null
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          discount?: number
          duration_months?: number
          end_date?: string
          final_amount?: never
          id?: string
          member_id?: string
          original_price?: number
          plan_id?: string | null
          plan_name?: string
          renewed_from?: string | null
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_renewed_from_fkey"
            columns: ["renewed_from"]
            isOneToOne: false
            referencedRelation: "membership_overview"
            referencedColumns: ["membership_id"]
          },
          {
            foreignKeyName: "memberships_renewed_from_fkey"
            columns: ["renewed_from"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          auto_send: boolean
          days_before: number | null
          kind: Database["public"]["Enums"]["message_kind"]
          min_days_between: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_send?: boolean
          days_before?: number | null
          kind: Database["public"]["Enums"]["message_kind"]
          min_days_between?: number
          updated_at?: string
        }
        Update: {
          auto_send?: boolean
          days_before?: number | null
          kind?: Database["public"]["Enums"]["message_kind"]
          min_days_between?: number
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          idempotency_key: string
          member_id: string
          membership_id: string
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          paid_at: string
          recorded_by: string | null
          transaction_ref: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          idempotency_key: string
          member_id: string
          membership_id: string
          method: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          paid_at?: string
          recorded_by?: string | null
          transaction_ref?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          idempotency_key?: string
          member_id?: string
          membership_id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          paid_at?: string
          recorded_by?: string | null
          transaction_ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "membership_overview"
            referencedColumns: ["membership_id"]
          },
          {
            foreignKeyName: "payments_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      renewal_history: {
        Row: {
          created_at: string
          id: string
          member_id: string
          new_membership_id: string
          previous_membership_id: string | null
          renewed_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          new_membership_id: string
          previous_membership_id?: string | null
          renewed_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          new_membership_id?: string
          previous_membership_id?: string | null
          renewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "renewal_history_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renewal_history_new_membership_id_fkey"
            columns: ["new_membership_id"]
            isOneToOne: true
            referencedRelation: "membership_overview"
            referencedColumns: ["membership_id"]
          },
          {
            foreignKeyName: "renewal_history_new_membership_id_fkey"
            columns: ["new_membership_id"]
            isOneToOne: true
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renewal_history_previous_membership_id_fkey"
            columns: ["previous_membership_id"]
            isOneToOne: false
            referencedRelation: "membership_overview"
            referencedColumns: ["membership_id"]
          },
          {
            foreignKeyName: "renewal_history_previous_membership_id_fkey"
            columns: ["previous_membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_message_logs: {
        Row: {
          body: string
          channel: Database["public"]["Enums"]["message_channel"]
          created_at: string
          error: string | null
          id: string
          kind: Database["public"]["Enums"]["message_kind"]
          member_id: string
          membership_id: string | null
          phone: string
          provider_message_id: string | null
          sent_by: string | null
          status: Database["public"]["Enums"]["message_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          error?: string | null
          id?: string
          kind: Database["public"]["Enums"]["message_kind"]
          member_id: string
          membership_id?: string | null
          phone: string
          provider_message_id?: string | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["message_status"]
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          error?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["message_kind"]
          member_id?: string
          membership_id?: string | null
          phone?: string
          provider_message_id?: string | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["message_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_message_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_logs_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "membership_overview"
            referencedColumns: ["membership_id"]
          },
          {
            foreignKeyName: "whatsapp_message_logs_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      membership_overview: {
        Row: {
          amount_due: number | null
          amount_paid: number | null
          discount: number | null
          duration_months: number | null
          end_date: string | null
          final_amount: number | null
          full_name: string | null
          gender: Database["public"]["Enums"]["member_gender"] | null
          is_archived: boolean | null
          last_paid_at: string | null
          member_code: string | null
          member_id: string | null
          membership_id: string | null
          membership_status: string | null
          mobile: string | null
          original_price: number | null
          payment_status: string | null
          plan_name: string | null
          start_date: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "memberships_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      assign_owner_by_email: { Args: { _email: string }; Returns: string }
      register_member_with_membership: {
        Args: {
          p_address: string
          p_age: number
          p_discount: number
          p_email: string
          p_emergency_contact: string
          p_full_name: string
          p_gender: Database["public"]["Enums"]["member_gender"]
          p_joining_date: string
          p_mobile: string
          p_notes: string
          p_plan_id: string
          p_start_date: string
          p_whatsapp_consent: boolean
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "owner" | "receptionist"
      member_gender: "men" | "women"
      message_channel: "manual" | "api"
      message_kind:
        | "expiry_reminder"
        | "pending_fee"
        | "overdue_fee"
        | "renewal_reminder"
        | "payment_confirmation"
      message_status: "pending" | "sent" | "failed"
      payment_method: "cash" | "upi" | "bank_transfer" | "other"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["owner", "receptionist"],
      member_gender: ["men", "women"],
      message_channel: ["manual", "api"],
      message_kind: [
        "expiry_reminder",
        "pending_fee",
        "overdue_fee",
        "renewal_reminder",
        "payment_confirmation",
      ],
      message_status: ["pending", "sent", "failed"],
      payment_method: ["cash", "upi", "bank_transfer", "other"],
    },
  },
} as const
