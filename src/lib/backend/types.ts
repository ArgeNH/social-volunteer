// This file was auto-generated. Do not edit.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      ai_usage: {
        Row: {
          bucket_start: string
          count: number
          key: string
          kind: string
        }
        Insert: {
          bucket_start: string
          count?: number
          key: string
          kind: string
        }
        Update: {
          bucket_start?: string
          count?: number
          key?: string
          kind?: string
        }
        Relationships: []
      }
      applications: {
        Row: {
          applied_at: string
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          decided_at: string | null
          hours: number | null
          hours_confirmed_at: string | null
          id: string
          message: string | null
          moved_at: string | null
          previous_ends_at: string | null
          previous_starts_at: string | null
          session_id: string
          status: Database["public"]["Enums"]["application_status"]
          volunteer_id: string
        }
        Insert: {
          applied_at?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          decided_at?: string | null
          hours?: number | null
          hours_confirmed_at?: string | null
          id?: string
          message?: string | null
          moved_at?: string | null
          previous_ends_at?: string | null
          previous_starts_at?: string | null
          session_id: string
          status: Database["public"]["Enums"]["application_status"]
          volunteer_id?: string
        }
        Update: {
          applied_at?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          decided_at?: string | null
          hours?: number | null
          hours_confirmed_at?: string | null
          id?: string
          message?: string | null
          moved_at?: string | null
          previous_ends_at?: string | null
          previous_starts_at?: string | null
          session_id?: string
          status?: Database["public"]["Enums"]["application_status"]
          volunteer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "opportunity_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      certificates: {
        Row: {
          code: string
          id: string
          issued_at: string
          opportunity_id: string
          opportunity_title: string
          org_name: string
          session_dates: string[]
          total_hours: number
          volunteer_id: string
          volunteer_name: string
        }
        Insert: {
          code: string
          id?: string
          issued_at?: string
          opportunity_id: string
          opportunity_title: string
          org_name: string
          session_dates: string[]
          total_hours: number
          volunteer_id: string
          volunteer_name: string
        }
        Update: {
          code?: string
          id?: string
          issued_at?: string
          opportunity_id?: string
          opportunity_title?: string
          org_name?: string
          session_dates?: string[]
          total_hours?: number
          volunteer_id?: string
          volunteer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      digest_log: {
        Row: {
          sent_at: string
          user_id: string
          week_key: string
        }
        Insert: {
          sent_at?: string
          user_id: string
          week_key: string
        }
        Update: {
          sent_at?: string
          user_id?: string
          week_key?: string
        }
        Relationships: []
      }
      email_log: {
        Row: {
          application_id: string | null
          claim_id: string | null
          created_at: string | null
          cycle: string
          error: string | null
          id: number
          kind: string
          message: Json | null
          opportunity_id: string | null
          organization_id: string | null
          recipient: string
          report_target_id: string | null
          review_id: string | null
          sent_at: string | null
          session_id: string | null
        }
        Insert: {
          application_id?: string | null
          claim_id?: string | null
          created_at?: string | null
          cycle: string
          error?: string | null
          id?: never
          kind: string
          message?: Json | null
          opportunity_id?: string | null
          organization_id?: string | null
          recipient: string
          report_target_id?: string | null
          review_id?: string | null
          sent_at?: string | null
          session_id?: string | null
        }
        Update: {
          application_id?: string | null
          claim_id?: string | null
          created_at?: string | null
          cycle?: string
          error?: string | null
          id?: never
          kind?: string
          message?: Json | null
          opportunity_id?: string | null
          organization_id?: string | null
          recipient?: string
          report_target_id?: string | null
          review_id?: string | null
          sent_at?: string | null
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_log_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "organization_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "opportunity_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          opportunity_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          opportunity_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          opportunity_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          address: string | null
          auto_approve: boolean
          cause: Database["public"]["Enums"]["cause"]
          city: string | null
          contact: string | null
          cost: string | null
          country: string | null
          created_at: string
          description: string
          duration_hours: number | null
          hidden_at: string | null
          id: string
          includes: Json
          is_remote: boolean
          is_sample: boolean
          languages: string[]
          lat: number | null
          lng: number | null
          min_age: number | null
          org_id: string
          recurrence_text: string | null
          region: string | null
          reviewed_on: string | null
          schedule_type: Database["public"]["Enums"]["schedule_type"]
          skills: string[]
          source_modified_on: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["opp_status"]
          title: string
        }
        Insert: {
          address?: string | null
          auto_approve?: boolean
          cause: Database["public"]["Enums"]["cause"]
          city?: string | null
          contact?: string | null
          cost?: string | null
          country?: string | null
          created_at?: string
          description: string
          duration_hours?: number | null
          hidden_at?: string | null
          id?: string
          includes?: Json
          is_remote?: boolean
          is_sample?: boolean
          languages?: string[]
          lat?: number | null
          lng?: number | null
          min_age?: number | null
          org_id: string
          recurrence_text?: string | null
          region?: string | null
          reviewed_on?: string | null
          schedule_type: Database["public"]["Enums"]["schedule_type"]
          skills?: string[]
          source_modified_on?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["opp_status"]
          title: string
        }
        Update: {
          address?: string | null
          auto_approve?: boolean
          cause?: Database["public"]["Enums"]["cause"]
          city?: string | null
          contact?: string | null
          cost?: string | null
          country?: string | null
          created_at?: string
          description?: string
          duration_hours?: number | null
          hidden_at?: string | null
          id?: string
          includes?: Json
          is_remote?: boolean
          is_sample?: boolean
          languages?: string[]
          lat?: number | null
          lng?: number | null
          min_age?: number | null
          org_id?: string
          recurrence_text?: string | null
          region?: string | null
          reviewed_on?: string | null
          schedule_type?: Database["public"]["Enums"]["schedule_type"]
          skills?: string[]
          source_modified_on?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["opp_status"]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_sessions: {
        Row: {
          cancelled_at: string | null
          ends_at: string
          id: string
          opportunity_id: string
          spots_confirmed: boolean
          spots_total: number
          starts_at: string
        }
        Insert: {
          cancelled_at?: string | null
          ends_at: string
          id?: string
          opportunity_id: string
          spots_confirmed?: boolean
          spots_total: number
          starts_at: string
        }
        Update: {
          cancelled_at?: string | null
          ends_at?: string
          id?: string
          opportunity_id?: string
          spots_confirmed?: boolean
          spots_total?: number
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_sessions_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      org_members: {
        Row: {
          org_id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Insert: {
          org_id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Update: {
          org_id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_claims: {
        Row: {
          created_at: string
          decided_at: string | null
          email: string
          id: string
          kind: Database["public"]["Enums"]["claim_kind"]
          legal_id: string | null
          message: string | null
          organization_id: string
          reason: string | null
          requester_id: string
          role_title: string
          status: Database["public"]["Enums"]["claim_status"]
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          email: string
          id?: string
          kind?: Database["public"]["Enums"]["claim_kind"]
          legal_id?: string | null
          message?: string | null
          organization_id: string
          reason?: string | null
          requester_id: string
          role_title: string
          status?: Database["public"]["Enums"]["claim_status"]
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          email?: string
          id?: string
          kind?: Database["public"]["Enums"]["claim_kind"]
          legal_id?: string | null
          message?: string | null
          organization_id?: string
          reason?: string | null
          requester_id?: string
          role_title?: string
          status?: Database["public"]["Enums"]["claim_status"]
        }
        Relationships: [
          {
            foreignKeyName: "organization_claims_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          city: string
          contact_phone: string | null
          contact_role: string | null
          country: string
          created_at: string
          decided_at: string | null
          description: string
          id: string
          is_sample: boolean
          legal_id: string
          name: string
          owner_user_id: string | null
          region: string
          rejection_reason: string | null
          socials: Json
          status: Database["public"]["Enums"]["org_status"]
          verified_at: string | null
          website: string | null
        }
        Insert: {
          city: string
          contact_phone?: string | null
          contact_role?: string | null
          country?: string
          created_at?: string
          decided_at?: string | null
          description: string
          id?: string
          is_sample?: boolean
          legal_id: string
          name: string
          owner_user_id?: string | null
          region: string
          rejection_reason?: string | null
          socials?: Json
          status?: Database["public"]["Enums"]["org_status"]
          verified_at?: string | null
          website?: string | null
        }
        Update: {
          city?: string
          contact_phone?: string | null
          contact_role?: string | null
          country?: string
          created_at?: string
          decided_at?: string | null
          description?: string
          id?: string
          is_sample?: boolean
          legal_id?: string
          name?: string
          owner_user_id?: string | null
          region?: string
          rejection_reason?: string | null
          socials?: Json
          status?: Database["public"]["Enums"]["org_status"]
          verified_at?: string | null
          website?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          adult_confirmed_at: string | null
          created_at: string
          digest_opt_in: boolean
          display_name: string | null
          favorite_causes: Database["public"]["Enums"]["cause"][]
          home_city: string | null
          home_lat: number | null
          home_lng: number | null
          is_admin: boolean
          locale: string
          privacy_accepted_at: string | null
          user_id: string
        }
        Insert: {
          adult_confirmed_at?: string | null
          created_at?: string
          digest_opt_in?: boolean
          display_name?: string | null
          favorite_causes?: Database["public"]["Enums"]["cause"][]
          home_city?: string | null
          home_lat?: number | null
          home_lng?: number | null
          is_admin?: boolean
          locale?: string
          privacy_accepted_at?: string | null
          user_id?: string
        }
        Update: {
          adult_confirmed_at?: string | null
          created_at?: string
          digest_opt_in?: boolean
          display_name?: string | null
          favorite_causes?: Database["public"]["Enums"]["cause"][]
          home_city?: string | null
          home_lat?: number | null
          home_lng?: number | null
          is_admin?: boolean
          locale?: string
          privacy_accepted_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
          status: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string
          status?: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string
          status?: Database["public"]["Enums"]["report_status"]
          target_id?: string
          target_type?: Database["public"]["Enums"]["report_target"]
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          hidden_at: string | null
          id: string
          organization_id: string
          rating: number
          updated_at: string
          volunteer_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          hidden_at?: string | null
          id?: string
          organization_id: string
          rating: number
          updated_at?: string
          volunteer_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          hidden_at?: string | null
          id?: string
          organization_id?: string
          rating?: number
          updated_at?: string
          volunteer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_decide_claim: {
        Args: {
          p_decision: Database["public"]["Enums"]["claim_status"]
          p_id: string
          p_reason?: string
        }
        Returns: undefined
      }
      admin_decide_organization: {
        Args: {
          p_decision: Database["public"]["Enums"]["org_status"]
          p_org_id: string
          p_reason?: string
        }
        Returns: undefined
      }
      admin_known_organizations: {
        Args: never
        Returns: {
          has_owner: boolean
          id: string
          legal_id: string
          name: string
          status: Database["public"]["Enums"]["org_status"]
          website: string
        }[]
      }
      admin_open_claims: {
        Args: never
        Returns: {
          account_email: string
          account_name: string
          created_at: string
          email: string
          id: string
          kind: Database["public"]["Enums"]["claim_kind"]
          legal_id: string
          message: string
          org_city: string
          org_name: string
          org_website: string
          organization_id: string
          role_title: string
        }[]
      }
      admin_open_reports: {
        Args: never
        Returns: {
          count: number
          details: string[]
          first_reported_at: string
          organization_id: string
          organization_name: string
          rating: number
          reasons: Database["public"]["Enums"]["report_reason"][]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
          title: string
        }[]
      }
      admin_public_calls: {
        Args: never
        Returns: {
          id: string
          org_name: string
          reviewed_on: string
          source_modified_on: string
          source_url: string
          title: string
          visible: boolean
        }[]
      }
      admin_resolve_reports: {
        Args: {
          p_action: string
          p_target_id: string
          p_target_type: Database["public"]["Enums"]["report_target"]
        }
        Returns: undefined
      }
      admin_review_public_call: {
        Args: { p_action: string; p_id: string }
        Returns: undefined
      }
      application_recipients: {
        Args: { p_application_id: string }
        Returns: {
          applied_at: string
          approved_cancel_cycle: string
          created_at: string
          opportunity_id: string
          opportunity_title: string
          org_name: string
          owner_email: string
          owner_locale: string
          pending_cancel_cycle: string
          received_cycle: string
          starts_at: string
          volunteer_email: string
          volunteer_locale: string
          volunteer_name: string
        }[]
      }
      apply_to_session: {
        Args: { p_message?: string; p_session_id: string }
        Returns: {
          application_id: string
          status: Database["public"]["Enums"]["application_status"]
        }[]
      }
      cancel_application: {
        Args: { p_id: string }
        Returns: Database["public"]["Enums"]["application_status"]
      }
      change_notices: {
        Args: { p_opportunity_id: string }
        Returns: {
          application_id: string
          cancelled_by: string
          cycle: string
          email: string
          ends_at: string
          kind: string
          locale: string
          opportunity_title: string
          org_name: string
          previous_ends_at: string
          previous_starts_at: string
          starts_at: string
          volunteer_name: string
        }[]
      }
      claim_decision_recipients: {
        Args: { p_claim_id: string }
        Returns: {
          claim_id: string
          decided_at: string
          email: string
          kind: Database["public"]["Enums"]["claim_kind"]
          locale: string
          org_name: string
          organization_id: string
          reason: string
          status: Database["public"]["Enums"]["claim_status"]
        }[]
      }
      confirm_hours: {
        Args: { p_hours: number; p_id: string }
        Returns: boolean
      }
      decide_application: {
        Args: {
          p_decision: Database["public"]["Enums"]["application_status"]
          p_id: string
        }
        Returns: Database["public"]["Enums"]["application_status"]
      }
      digest_opportunities_for_user: {
        Args: {
          p_days?: number
          p_favorite_causes?: Database["public"]["Enums"]["cause"][]
          p_home_lat?: number
          p_home_lng?: number
          p_limit?: number
          p_radius_km?: number
        }
        Returns: {
          cause: Database["public"]["Enums"]["cause"]
          city: string
          distance_km: number
          id: string
          is_remote: boolean
          next_session_at: string
          org_name: string
          source_url: string
          title: string
        }[]
      }
      due_digest_subscribers: {
        Args: { p_week_key: string }
        Returns: {
          display_name: string
          email: string
          favorite_causes: Database["public"]["Enums"]["cause"][]
          home_lat: number
          home_lng: number
          locale: string
          user_id: string
        }[]
      }
      due_hours_reminders: {
        Args: never
        Returns: {
          cycle: string
          email: string
          locale: string
          opportunity_title: string
          org_name: string
          session_id: string
          starts_at: string
          volunteers: number
        }[]
      }
      due_reminders: {
        Args: never
        Returns: {
          application_id: string
          cycle: string
          email: string
          locale: string
          opportunity_id: string
          opportunity_title: string
          org_name: string
          starts_at: string
          volunteer_name: string
        }[]
      }
      impact_summary: { Args: never; Returns: Json }
      issue_certificate: { Args: { p_opportunity_id: string }; Returns: string }
      my_applications: {
        Args: never
        Returns: {
          applied_at: string
          cancelled_by: string
          ends_at: string
          hours: number
          id: string
          is_public: boolean
          opportunity_id: string
          opportunity_title: string
          org_name: string
          starts_at: string
          status: Database["public"]["Enums"]["application_status"]
        }[]
      }
      my_claims: {
        Args: never
        Returns: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["claim_kind"]
          org_name: string
          organization_id: string
          reason: string
          status: Database["public"]["Enums"]["claim_status"]
        }[]
      }
      my_organization: {
        Args: never
        Returns: {
          city: string
          contact_phone: string | null
          contact_role: string | null
          country: string
          created_at: string
          decided_at: string | null
          description: string
          id: string
          is_sample: boolean
          legal_id: string
          name: string
          owner_user_id: string | null
          region: string
          rejection_reason: string | null
          socials: Json
          status: Database["public"]["Enums"]["org_status"]
          verified_at: string | null
          website: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "organizations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      my_review_options: {
        Args: never
        Returns: {
          comment: string
          hidden: boolean
          organization_id: string
          organization_name: string
          rating: number
        }[]
      }
      opportunity_hidden_recipient: {
        Args: { p_opportunity_id: string }
        Returns: {
          cycle: string
          email: string
          locale: string
          opportunity_title: string
          org_name: string
        }[]
      }
      opportunity_places: {
        Args: never
        Returns: {
          city: string
          country: string
          region: string
          total: number
        }[]
      }
      org_applications: {
        Args: { p_org_id: string }
        Returns: {
          applied_at: string
          ends_at: string
          hours: number
          hours_confirmed_at: string
          id: string
          message: string
          opportunity_id: string
          opportunity_title: string
          session_id: string
          starts_at: string
          status: Database["public"]["Enums"]["application_status"]
          volunteer_email: string
          volunteer_name: string
        }[]
      }
      organization_decision_recipient: {
        Args: { p_org_id: string }
        Returns: {
          decided_at: string
          email: string
          locale: string
          org_name: string
          reason: string
          status: Database["public"]["Enums"]["org_status"]
        }[]
      }
      organization_received_recipient: {
        Args: { p_org_id: string }
        Returns: {
          cycle: string
          email: string
          locale: string
          org_name: string
        }[]
      }
      organization_reviews: {
        Args: { p_org_id: string }
        Returns: {
          author_name: string
          comment: string
          id: string
          rating: number
          updated_at: string
        }[]
      }
      pending_organizations: {
        Args: never
        Returns: {
          account_created_at: string
          account_email: string
          account_name: string
          city: string
          contact_phone: string
          contact_role: string
          created_at: string
          decided_at: string
          description: string
          id: string
          legal_id: string
          name: string
          region: string
          socials: Json
          website: string
        }[]
      }
      receive_applications_here: { Args: { p_id: string }; Returns: string[] }
      recently_reviewed: { Args: { p_reviewed_on: string }; Returns: boolean }
      replace_session: {
        Args: { p_id: string; p_move?: boolean; p_to: string }
        Returns: undefined
      }
      request_organization_claim: {
        Args: {
          p_email: string
          p_kind?: Database["public"]["Enums"]["claim_kind"]
          p_legal_id?: string
          p_message?: string
          p_org_id: string
          p_role_title: string
        }
        Returns: string
      }
      resubmit_organization: {
        Args: {
          p_city: string
          p_contact_phone?: string
          p_contact_role?: string
          p_description: string
          p_legal_id: string
          p_name: string
          p_org_id: string
          p_region: string
          p_socials: Json
          p_website: string
        }
        Returns: undefined
      }
      review_created_recipient: {
        Args: { p_review_id: string }
        Returns: {
          cycle: string
          email: string
          locale: string
          org_name: string
          organization_id: string
        }[]
      }
      review_is_public: { Args: { p_id: string }; Returns: boolean }
      review_request_recipients: {
        Args: { p_id: string; p_subject: string }
        Returns: {
          cycle: string
          email: string
          locale: string
          name: string
          topic: string
        }[]
      }
      save_opportunity_sessions: {
        Args: {
          p_insert: Json
          p_move?: boolean
          p_opportunity_id: string
          p_remove: string[]
          p_replace: Json
          p_update: Json
        }
        Returns: undefined
      }
      save_review: {
        Args: { p_comment: string; p_org_id: string; p_rating: number }
        Returns: string
      }
      search_opportunities: {
        Args: {
          p_cause?: Database["public"]["Enums"]["cause"]
          p_city?: string
          p_country?: string
          p_from?: string
          p_lat?: number
          p_limit?: number
          p_lng?: number
          p_mode?: string
          p_q?: string
          p_radius_km?: number
          p_region?: string
          p_sort?: string
          p_to?: string
          p_weekdays?: number[]
        }
        Returns: {
          cause: Database["public"]["Enums"]["cause"]
          city: string
          distance_km: number
          id: string
          is_remote: boolean
          is_sample: boolean
          lat: number
          lng: number
          next_session_at: string
          org_name: string
          source_url: string
          title: string
        }[]
      }
      session_spots: {
        Args: { p_session_ids: string[] }
        Returns: {
          approved: number
          session_id: string
        }[]
      }
      take_ai_usage: {
        Args: {
          p_daily_cap?: number
          p_key: string
          p_kind: string
          p_limit: number
          p_window: string
        }
        Returns: boolean
      }
      take_failed_emails: {
        Args: never
        Returns: {
          id: number
          message: Json
          recipient: string
        }[]
      }
      verify_certificate: {
        Args: { p_code: string }
        Returns: {
          code: string
          issued_at: string
          opportunity_title: string
          org_name: string
          session_dates: string[]
          total_hours: number
          volunteer_name: string
        }[]
      }
    }
    Enums: {
      application_status: "pending" | "approved" | "rejected" | "cancelled"
      cause:
        | "environment"
        | "animals"
        | "education"
        | "health"
        | "hunger_poverty"
        | "equality_inclusion"
        | "children_elderly"
        | "emergencies"
      claim_kind: "manage" | "remove"
      claim_status: "pending" | "approved" | "rejected"
      member_role: "owner" | "member"
      opp_status: "draft" | "published" | "closed"
      org_status: "pending" | "verified" | "rejected"
      report_reason: "scam" | "false_info" | "inappropriate" | "other"
      report_status: "open" | "dismissed" | "actioned"
      report_target: "opportunity" | "review"
      schedule_type: "one_off" | "recurring"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalAmplify">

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
      application_status: ["pending", "approved", "rejected", "cancelled"],
      cause: [
        "environment",
        "animals",
        "education",
        "health",
        "hunger_poverty",
        "equality_inclusion",
        "children_elderly",
        "emergencies",
      ],
      claim_kind: ["manage", "remove"],
      claim_status: ["pending", "approved", "rejected"],
      member_role: ["owner", "member"],
      opp_status: ["draft", "published", "closed"],
      org_status: ["pending", "verified", "rejected"],
      report_reason: ["scam", "false_info", "inappropriate", "other"],
      report_status: ["open", "dismissed", "actioned"],
      report_target: ["opportunity", "review"],
      schedule_type: ["one_off", "recurring"],
    },
  },
} as const
