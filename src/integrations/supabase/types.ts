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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      application_children: {
        Row: {
          agreement_consent_signed: boolean
          agreement_consent_url: string | null
          application_id: string
          birthday: string
          church_name: string | null
          created_at: string
          first_name: string
          grade: string
          guardian_email: string | null
          guardian_name: string
          guardian_phone: string
          id: string
          is_part_of_church: boolean
          last_name: string
          observation_consent_signed: boolean
          observation_consent_url: string | null
          photo_consent_signed: boolean
          photo_consent_url: string | null
          photo_url: string | null
          updated_at: string
        }
        Insert: {
          agreement_consent_signed?: boolean
          agreement_consent_url?: string | null
          application_id: string
          birthday: string
          church_name?: string | null
          created_at?: string
          first_name: string
          grade: string
          guardian_email?: string | null
          guardian_name: string
          guardian_phone: string
          id?: string
          is_part_of_church?: boolean
          last_name: string
          observation_consent_signed?: boolean
          observation_consent_url?: string | null
          photo_consent_signed?: boolean
          photo_consent_url?: string | null
          photo_url?: string | null
          updated_at?: string
        }
        Update: {
          agreement_consent_signed?: boolean
          agreement_consent_url?: string | null
          application_id?: string
          birthday?: string
          church_name?: string | null
          created_at?: string
          first_name?: string
          grade?: string
          guardian_email?: string | null
          guardian_name?: string
          guardian_phone?: string
          id?: string
          is_part_of_church?: boolean
          last_name?: string
          observation_consent_signed?: boolean
          observation_consent_url?: string | null
          photo_consent_signed?: boolean
          photo_consent_url?: string | null
          photo_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_children_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          created_at: string
          id: string
          language: string
          notes: string | null
          parent_address: string | null
          parent_email: string
          parent_first_name: string
          parent_last_name: string
          parent_phone: string
          reviewed_at: string | null
          reviewed_by: string | null
          site_id: string | null
          spouse_email: string | null
          spouse_first_name: string | null
          spouse_last_name: string | null
          spouse_phone: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          language?: string
          notes?: string | null
          parent_address?: string | null
          parent_email: string
          parent_first_name: string
          parent_last_name: string
          parent_phone: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          site_id?: string | null
          spouse_email?: string | null
          spouse_first_name?: string | null
          spouse_last_name?: string | null
          spouse_phone?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          language?: string
          notes?: string | null
          parent_address?: string | null
          parent_email?: string
          parent_first_name?: string
          parent_last_name?: string
          parent_phone?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          site_id?: string | null
          spouse_email?: string | null
          spouse_first_name?: string | null
          spouse_last_name?: string | null
          spouse_phone?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          created_at: string
          event_id: string
          id: string
          notes: string | null
          person_id: string
          recorded_at: string
          recorded_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          notes?: string | null
          person_id: string
          recorded_at?: string
          recorded_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          notes?: string | null
          person_id?: string
          recorded_at?: string
          recorded_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      countries: {
        Row: {
          code: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          end_time: string
          event_date: string
          event_type: Database["public"]["Enums"]["event_type"]
          group_id: string
          guest_company: string | null
          guest_industry: string | null
          guest_name: string | null
          id: string
          recurrence_end_date: string | null
          recurrence_pattern: string | null
          start_time: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_time: string
          event_date: string
          event_type?: Database["public"]["Enums"]["event_type"]
          group_id: string
          guest_company?: string | null
          guest_industry?: string | null
          guest_name?: string | null
          id?: string
          recurrence_end_date?: string | null
          recurrence_pattern?: string | null
          start_time: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_time?: string
          event_date?: string
          event_type?: Database["public"]["Enums"]["event_type"]
          group_id?: string
          guest_company?: string | null
          guest_industry?: string | null
          guest_name?: string | null
          id?: string
          recurrence_end_date?: string | null
          recurrence_pattern?: string | null
          start_time?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_notes: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          group_id: string
          id: string
          updated_at: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          group_id: string
          id?: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          group_id?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_notes_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          assigned_user_id: string | null
          created_at: string
          grade_level: string
          id: string
          image_url: string | null
          is_open: boolean
          meeting_days: string
          meeting_time: string
          name: string
          site_id: string
          timezone: string
          updated_at: string
        }
        Insert: {
          assigned_user_id?: string | null
          created_at?: string
          grade_level: string
          id?: string
          image_url?: string | null
          is_open?: boolean
          meeting_days: string
          meeting_time: string
          name: string
          site_id: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          assigned_user_id?: string | null
          created_at?: string
          grade_level?: string
          id?: string
          image_url?: string | null
          is_open?: boolean
          meeting_days?: string
          meeting_time?: string
          name?: string
          site_id?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_assigned_user_id_fkey"
            columns: ["assigned_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      guardians: {
        Row: {
          address: string | null
          created_at: string
          email: string | null
          first_name: string
          id: string
          last_name: string
          phone: string | null
          relationship: string | null
          site_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          email?: string | null
          first_name: string
          id?: string
          last_name: string
          phone?: string | null
          relationship?: string | null
          site_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string | null
          first_name?: string
          id?: string
          last_name?: string
          phone?: string | null
          relationship?: string | null
          site_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guardians_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      kid_guardians: {
        Row: {
          guardian_id: string
          kid_id: string
        }
        Insert: {
          guardian_id: string
          kid_id: string
        }
        Update: {
          guardian_id?: string
          kid_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kid_guardians_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kid_guardians_kid_id_fkey"
            columns: ["kid_id"]
            isOneToOne: false
            referencedRelation: "kids"
            referencedColumns: ["id"]
          },
        ]
      }
      kids: {
        Row: {
          agreement_consent: boolean | null
          birthday: string
          created_at: string
          first_name: string
          group_id: string | null
          id: string
          last_name: string
          notes: string | null
          observation_consent: boolean | null
          photo_consent: boolean | null
          photo_url: string | null
          site_id: string
          status: Database["public"]["Enums"]["person_status"]
          updated_at: string
        }
        Insert: {
          agreement_consent?: boolean | null
          birthday: string
          created_at?: string
          first_name: string
          group_id?: string | null
          id?: string
          last_name: string
          notes?: string | null
          observation_consent?: boolean | null
          photo_consent?: boolean | null
          photo_url?: string | null
          site_id: string
          status?: Database["public"]["Enums"]["person_status"]
          updated_at?: string
        }
        Update: {
          agreement_consent?: boolean | null
          birthday?: string
          created_at?: string
          first_name?: string
          group_id?: string | null
          id?: string
          last_name?: string
          notes?: string | null
          observation_consent?: boolean | null
          photo_consent?: boolean | null
          photo_url?: string | null
          site_id?: string
          status?: Database["public"]["Enums"]["person_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kids_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kids_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          address: string | null
          agreement_consent: boolean | null
          birthday: string | null
          created_at: string
          email: string | null
          first_name: string
          gender: string | null
          household_id: string | null
          id: string
          is_child: boolean
          last_name: string
          notes: string | null
          observation_consent: boolean | null
          phone: string | null
          photo_consent: boolean | null
          photo_url: string | null
          status: Database["public"]["Enums"]["person_status"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          address?: string | null
          agreement_consent?: boolean | null
          birthday?: string | null
          created_at?: string
          email?: string | null
          first_name: string
          gender?: string | null
          household_id?: string | null
          id?: string
          is_child?: boolean
          last_name: string
          notes?: string | null
          observation_consent?: boolean | null
          phone?: string | null
          photo_consent?: boolean | null
          photo_url?: string | null
          status?: Database["public"]["Enums"]["person_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          agreement_consent?: boolean | null
          birthday?: string | null
          created_at?: string
          email?: string | null
          first_name?: string
          gender?: string | null
          household_id?: string | null
          id?: string
          is_child?: boolean
          last_name?: string
          notes?: string | null
          observation_consent?: boolean | null
          phone?: string | null
          photo_consent?: boolean | null
          photo_url?: string | null
          status?: Database["public"]["Enums"]["person_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "people_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      person_groups: {
        Row: {
          created_at: string
          group_id: string
          is_active: boolean | null
          person_id: string
          removed_at: string | null
          role: Database["public"]["Enums"]["group_membership_role"]
        }
        Insert: {
          created_at?: string
          group_id: string
          is_active?: boolean | null
          person_id: string
          removed_at?: string | null
          role?: Database["public"]["Enums"]["group_membership_role"]
        }
        Update: {
          created_at?: string
          group_id?: string
          is_active?: boolean | null
          person_id?: string
          removed_at?: string | null
          role?: Database["public"]["Enums"]["group_membership_role"]
        }
        Relationships: [
          {
            foreignKeyName: "person_groups_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_groups_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      resources: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          event_id: string | null
          group_id: string
          id: string
          name: string
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_id?: string | null
          group_id: string
          id?: string
          name: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_id?: string | null
          group_id?: string
          id?: string
          name?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "resources_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      sites: {
        Row: {
          address: string | null
          contact_email: string | null
          contact_phone: string | null
          country: string
          country_id: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country: string
          country_id?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string
          country_id?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sites_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      user_countries: {
        Row: {
          country_id: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          country_id: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          country_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_countries_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sites: {
        Row: {
          created_at: string
          id: string
          phone: string | null
          site_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          phone?: string | null
          site_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          phone?: string | null
          site_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_sites_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_sites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      user_has_group_access: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      user_has_site_access: {
        Args: { _site_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "master_admin" | "country_leader" | "site_leader" | "mentor"
      event_type: "regular" | "guest" | "family_site_visit"
      group_membership_role: "member" | "leader"
      person_status: "active" | "inactive" | "former"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["master_admin", "country_leader", "site_leader", "mentor"],
      event_type: ["regular", "guest", "family_site_visit"],
      group_membership_role: ["member", "leader"],
      person_status: ["active", "inactive", "former"],
    },
  },
} as const
