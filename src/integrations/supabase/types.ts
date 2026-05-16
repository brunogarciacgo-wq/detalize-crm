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
      access_tokens: {
        Row: {
          client_id: string
          created_at: string | null
          created_by: string | null
          expires_at: string
          id: string
          revoked: boolean | null
          token: string
          used_at: string | null
          used_count: number | null
        }
        Insert: {
          client_id: string
          created_at?: string | null
          created_by?: string | null
          expires_at: string
          id?: string
          revoked?: boolean | null
          token?: string
          used_at?: string | null
          used_count?: number | null
        }
        Update: {
          client_id?: string
          created_at?: string | null
          created_by?: string | null
          expires_at?: string
          id?: string
          revoked?: boolean | null
          token?: string
          used_at?: string | null
          used_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "access_tokens_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          appointment_date: string
          appointment_time: string
          client_id: string
          created_at: string
          duration_minutes: number | null
          end_time: string | null
          estimated_value: number
          id: string
          notes: string | null
          owner_id: string
          payment_method: string
          reminder_channel: string | null
          reminder_message: string | null
          reminder_sent: boolean
          reminder_sent_at: string | null
          seen_by_admin: boolean
          service_type: string
          source: string
          status: string
          updated_at: string
          vehicle_id: string | null
          vehicle_type: string
          whatsapp_notification_sent: boolean | null
          whatsapp_notification_sent_at: string | null
          work_status: string
        }
        Insert: {
          appointment_date: string
          appointment_time: string
          client_id: string
          created_at?: string
          duration_minutes?: number | null
          end_time?: string | null
          estimated_value: number
          id?: string
          notes?: string | null
          owner_id?: string
          payment_method: string
          reminder_channel?: string | null
          reminder_message?: string | null
          reminder_sent?: boolean
          reminder_sent_at?: string | null
          seen_by_admin?: boolean
          service_type: string
          source?: string
          status?: string
          updated_at?: string
          vehicle_id?: string | null
          vehicle_type: string
          whatsapp_notification_sent?: boolean | null
          whatsapp_notification_sent_at?: string | null
          work_status?: string
        }
        Update: {
          appointment_date?: string
          appointment_time?: string
          client_id?: string
          created_at?: string
          duration_minutes?: number | null
          end_time?: string | null
          estimated_value?: number
          id?: string
          notes?: string | null
          owner_id?: string
          payment_method?: string
          reminder_channel?: string | null
          reminder_message?: string | null
          reminder_sent?: boolean
          reminder_sent_at?: string | null
          seen_by_admin?: boolean
          service_type?: string
          source?: string
          status?: string
          updated_at?: string
          vehicle_id?: string | null
          vehicle_type?: string
          whatsapp_notification_sent?: boolean | null
          whatsapp_notification_sent_at?: string | null
          work_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      cashback_movimentacoes: {
        Row: {
          amount: number
          balance_after: number
          client_id: string
          created_at: string
          id: string
          owner_id: string
          reason: string | null
          source: string | null
          source_id: string | null
          type: string
        }
        Insert: {
          amount: number
          balance_after?: number
          client_id: string
          created_at?: string
          id?: string
          owner_id: string
          reason?: string | null
          source?: string | null
          source_id?: string | null
          type: string
        }
        Update: {
          amount?: number
          balance_after?: number
          client_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          reason?: string | null
          source?: string | null
          source_id?: string | null
          type?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          auth_user_id: string | null
          birth_date: string | null
          cashback_balance: number
          cpf: string | null
          created_at: string
          email: string | null
          first_reactivation_sent_at: string | null
          google_review: boolean | null
          google_review_date: string | null
          id: string
          instagram: string | null
          instagram_post: boolean | null
          instagram_post_date: string | null
          loyalty_level: string
          name: string
          owner_id: string
          phone: string
          second_reactivation_sent_at: string | null
          updated_at: string
          welcome_bonus_granted: boolean
        }
        Insert: {
          auth_user_id?: string | null
          birth_date?: string | null
          cashback_balance?: number
          cpf?: string | null
          created_at?: string
          email?: string | null
          first_reactivation_sent_at?: string | null
          google_review?: boolean | null
          google_review_date?: string | null
          id?: string
          instagram?: string | null
          instagram_post?: boolean | null
          instagram_post_date?: string | null
          loyalty_level?: string
          name: string
          owner_id?: string
          phone: string
          second_reactivation_sent_at?: string | null
          updated_at?: string
          welcome_bonus_granted?: boolean
        }
        Update: {
          auth_user_id?: string | null
          birth_date?: string | null
          cashback_balance?: number
          cpf?: string | null
          created_at?: string
          email?: string | null
          first_reactivation_sent_at?: string | null
          google_review?: boolean | null
          google_review_date?: string | null
          id?: string
          instagram?: string | null
          instagram_post?: boolean | null
          instagram_post_date?: string | null
          loyalty_level?: string
          name?: string
          owner_id?: string
          phone?: string
          second_reactivation_sent_at?: string | null
          updated_at?: string
          welcome_bonus_granted?: boolean
        }
        Relationships: []
      }
      company_settings: {
        Row: {
          address: string | null
          cnpj: string | null
          company_name: string
          created_at: string
          default_receipt_template: string
          footer_text: string | null
          id: string
          logo_url: string | null
          owner_id: string
          phone: string | null
          slug: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          cnpj?: string | null
          company_name?: string
          created_at?: string
          default_receipt_template?: string
          footer_text?: string | null
          id?: string
          logo_url?: string | null
          owner_id?: string
          phone?: string | null
          slug?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          cnpj?: string | null
          company_name?: string
          created_at?: string
          default_receipt_template?: string
          footer_text?: string | null
          id?: string
          logo_url?: string | null
          owner_id?: string
          phone?: string | null
          slug?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      employee_schedules: {
        Row: {
          created_at: string
          entry_time: string
          exit_time: string
          id: string
          is_active: boolean
          lunch_end: string
          lunch_start: string
          owner_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          entry_time?: string
          exit_time?: string
          id?: string
          is_active?: boolean
          lunch_end?: string
          lunch_start?: string
          owner_id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entry_time?: string
          exit_time?: string
          id?: string
          is_active?: boolean
          lunch_end?: string
          lunch_start?: string
          owner_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          categoria: string
          created_at: string
          data: string
          descricao: string
          forma_pagamento: string
          id: string
          owner_id: string
          status: string
          tipo_despesa: string
          updated_at: string
          valor: number
        }
        Insert: {
          categoria: string
          created_at?: string
          data?: string
          descricao: string
          forma_pagamento: string
          id?: string
          owner_id?: string
          status?: string
          tipo_despesa?: string
          updated_at?: string
          valor: number
        }
        Update: {
          categoria?: string
          created_at?: string
          data?: string
          descricao?: string
          forma_pagamento?: string
          id?: string
          owner_id?: string
          status?: string
          tipo_despesa?: string
          updated_at?: string
          valor?: number
        }
        Relationships: []
      }
      loyalty_points: {
        Row: {
          client_id: string
          created_at: string
          id: string
          owner_id: string
          points_per_hundred: number
          total_points: number
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          owner_id?: string
          points_per_hundred?: number
          total_points?: number
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          points_per_hundred?: number
          total_points?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_points_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_redemptions: {
        Row: {
          client_id: string
          id: string
          points_spent: number
          redeemed_at: string
          reward_id: string
        }
        Insert: {
          client_id: string
          id?: string
          points_spent: number
          redeemed_at?: string
          reward_id: string
        }
        Update: {
          client_id?: string
          id?: string
          points_spent?: number
          redeemed_at?: string
          reward_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_redemptions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "loyalty_rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_rewards: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          name: string
          points_required: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name: string
          points_required: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          points_required?: number
          updated_at?: string
        }
        Relationships: []
      }
      notification_logs: {
        Row: {
          appointment_id: string | null
          created_at: string | null
          error_message: string | null
          id: string
          message: string
          recipient_phone: string
          recipient_type: string
          sent_at: string | null
          status: string
        }
        Insert: {
          appointment_id?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          message: string
          recipient_phone: string
          recipient_type: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          message?: string
          recipient_phone?: string
          recipient_type?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      points_history: {
        Row: {
          balance_after: number
          client_id: string
          created_at: string
          id: string
          notes: string | null
          owner_id: string
          points_earned: number
          points_used: number
          source: string
          source_appointment_id: string | null
          source_service_id: string | null
        }
        Insert: {
          balance_after?: number
          client_id: string
          created_at?: string
          id?: string
          notes?: string | null
          owner_id?: string
          points_earned?: number
          points_used?: number
          source?: string
          source_appointment_id?: string | null
          source_service_id?: string | null
        }
        Update: {
          balance_after?: number
          client_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          owner_id?: string
          points_earned?: number
          points_used?: number
          source?: string
          source_appointment_id?: string | null
          source_service_id?: string | null
        }
        Relationships: []
      }
      ponto_auth_attempts: {
        Row: {
          attempts: number | null
          blocked_until: string | null
          created_at: string | null
          id: string
          name_lower: string
          window_start: string | null
        }
        Insert: {
          attempts?: number | null
          blocked_until?: string | null
          created_at?: string | null
          id?: string
          name_lower: string
          window_start?: string | null
        }
        Update: {
          attempts?: number | null
          blocked_until?: string | null
          created_at?: string | null
          id?: string
          name_lower?: string
          window_start?: string | null
        }
        Relationships: []
      }
      ponto_profiles: {
        Row: {
          created_at: string
          id: string
          name: string
          pin_hash: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id: string
          name: string
          pin_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          pin_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          nome: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id: string
          nome: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      reactivation_notifications: {
        Row: {
          client_id: string
          created_at: string
          id: string
          message_sent: string
          notification_stage: number
          owner_id: string
          phone: string
          sent_at: string
          status: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          message_sent: string
          notification_stage?: number
          owner_id?: string
          phone: string
          sent_at?: string
          status?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          message_sent?: string
          notification_stage?: number
          owner_id?: string
          phone?: string
          sent_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactivation_notifications_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      reactivation_settings: {
        Row: {
          created_at: string
          enabled: boolean
          first_message_template: string
          first_notification_days: number
          id: string
          owner_id: string
          second_message_template: string
          second_notification_days: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          first_message_template?: string
          first_notification_days?: number
          id?: string
          owner_id?: string
          second_message_template?: string
          second_notification_days?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          first_message_template?: string
          first_notification_days?: number
          id?: string
          owner_id?: string
          second_message_template?: string
          second_notification_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      receipts: {
        Row: {
          client_name: string
          client_phone: string
          created_at: string
          id: string
          notes: string | null
          owner_id: string
          payment_method: string
          receipt_number: number
          service_date: string
          service_id: string
          service_type: string
          template_type: string
          updated_at: string
          value: number
          vehicle_info: string | null
        }
        Insert: {
          client_name: string
          client_phone: string
          created_at?: string
          id?: string
          notes?: string | null
          owner_id?: string
          payment_method: string
          receipt_number: number
          service_date: string
          service_id: string
          service_type: string
          template_type?: string
          updated_at?: string
          value: number
          vehicle_info?: string | null
        }
        Update: {
          client_name?: string
          client_phone?: string
          created_at?: string
          id?: string
          notes?: string | null
          owner_id?: string
          payment_method?: string
          receipt_number?: number
          service_date?: string
          service_id?: string
          service_type?: string
          template_type?: string
          updated_at?: string
          value?: number
          vehicle_info?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "receipts_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_bundles: {
        Row: {
          created_at: string
          id: string
          included_service_id: string
          owner_id: string
          parent_service_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          included_service_id: string
          owner_id?: string
          parent_service_id: string
        }
        Update: {
          created_at?: string
          id?: string
          included_service_id?: string
          owner_id?: string
          parent_service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_bundles_included_service_id_fkey"
            columns: ["included_service_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_bundles_parent_service_id_fkey"
            columns: ["parent_service_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      service_checklist_progress: {
        Row: {
          appointment_id: string
          checklist_id: string
          completed_at: string | null
          completed_by: string | null
          completed_items: Json
          created_at: string
          id: string
          owner_id: string
          updated_at: string
        }
        Insert: {
          appointment_id: string
          checklist_id: string
          completed_at?: string | null
          completed_by?: string | null
          completed_items?: Json
          created_at?: string
          id?: string
          owner_id?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string
          checklist_id?: string
          completed_at?: string | null
          completed_by?: string | null
          completed_items?: Json
          created_at?: string
          id?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_checklists: {
        Row: {
          created_at: string
          id: string
          items: Json
          owner_id: string
          service_type: string
          sort_order: number | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          items?: Json
          owner_id?: string
          service_type: string
          sort_order?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          items?: Json
          owner_id?: string
          service_type?: string
          sort_order?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_photos: {
        Row: {
          created_at: string
          file_path: string
          id: string
          photo_type: string
          service_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          file_path: string
          id?: string
          photo_type: string
          service_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          file_path?: string
          id?: string
          photo_type?: string
          service_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_photos_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_types: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          image_url: string | null
          name: string
          owner_id: string | null
          popular: boolean
          price: number
          recommended: boolean
          updated_at: string
          vehicle_type: string | null
          visible_in_portal: boolean
        }
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          image_url?: string | null
          name: string
          owner_id?: string | null
          popular?: boolean
          price?: number
          recommended?: boolean
          updated_at?: string
          vehicle_type?: string | null
          visible_in_portal?: boolean
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          image_url?: string | null
          name?: string
          owner_id?: string | null
          popular?: boolean
          price?: number
          recommended?: boolean
          updated_at?: string
          vehicle_type?: string | null
          visible_in_portal?: boolean
        }
        Relationships: []
      }
      service_upsells: {
        Row: {
          active: boolean
          banner_url: string | null
          created_at: string
          id: string
          message: string | null
          offered_service_id: string
          owner_id: string
          priority: number
          promo_price: number
          title: string | null
          trigger_service_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          banner_url?: string | null
          created_at?: string
          id?: string
          message?: string | null
          offered_service_id: string
          owner_id?: string
          priority?: number
          promo_price?: number
          title?: string | null
          trigger_service_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          banner_url?: string | null
          created_at?: string
          id?: string
          message?: string | null
          offered_service_id?: string
          owner_id?: string
          priority?: number
          promo_price?: number
          title?: string | null
          trigger_service_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_upsells_offered_service_id_fkey"
            columns: ["offered_service_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_upsells_trigger_service_id_fkey"
            columns: ["trigger_service_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          client_id: string
          created_at: string
          id: string
          is_permuta: boolean
          notes: string | null
          owner_id: string
          payment_method: string
          payment_method_2: string | null
          payment_value_2: number | null
          service_date: string
          service_type: string
          updated_at: string
          value: number
          vehicle_id: string | null
          vehicle_type: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          is_permuta?: boolean
          notes?: string | null
          owner_id?: string
          payment_method: string
          payment_method_2?: string | null
          payment_value_2?: number | null
          service_date?: string
          service_type: string
          updated_at?: string
          value: number
          vehicle_id?: string | null
          vehicle_type: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          is_permuta?: boolean
          notes?: string | null
          owner_id?: string
          payment_method?: string
          payment_method_2?: string | null
          payment_value_2?: number | null
          service_date?: string
          service_type?: string
          updated_at?: string
          value?: number
          vehicle_id?: string | null
          vehicle_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          admin_whatsapp: string
          created_at: string | null
          id: string
          updated_at: string | null
        }
        Insert: {
          admin_whatsapp: string
          created_at?: string | null
          id?: string
          updated_at?: string | null
        }
        Update: {
          admin_whatsapp?: string
          created_at?: string | null
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      time_records: {
        Row: {
          created_at: string
          gps_valid: boolean | null
          id: string
          latitude: number | null
          longitude: number | null
          minutes_early: number | null
          minutes_late: number | null
          minutes_overtime: number | null
          notes: string | null
          owner_id: string
          record_date: string
          record_time: string
          record_type: Database["public"]["Enums"]["time_record_type"]
          status: Database["public"]["Enums"]["time_record_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          gps_valid?: boolean | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          minutes_early?: number | null
          minutes_late?: number | null
          minutes_overtime?: number | null
          notes?: string | null
          owner_id?: string
          record_date?: string
          record_time?: string
          record_type: Database["public"]["Enums"]["time_record_type"]
          status?: Database["public"]["Enums"]["time_record_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          gps_valid?: boolean | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          minutes_early?: number | null
          minutes_late?: number | null
          minutes_overtime?: number | null
          notes?: string | null
          owner_id?: string
          record_date?: string
          record_time?: string
          record_type?: Database["public"]["Enums"]["time_record_type"]
          status?: Database["public"]["Enums"]["time_record_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      time_tracking_settings: {
        Row: {
          created_at: string
          default_entry_time: string
          default_exit_time: string
          default_lunch_end: string
          default_lunch_start: string
          gps_enabled: boolean
          gps_latitude: number | null
          gps_longitude: number | null
          gps_radius_meters: number
          id: string
          lunch_duration_minutes: number
          owner_id: string
          tolerance_minutes: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          default_entry_time?: string
          default_exit_time?: string
          default_lunch_end?: string
          default_lunch_start?: string
          gps_enabled?: boolean
          gps_latitude?: number | null
          gps_longitude?: number | null
          gps_radius_meters?: number
          id?: string
          lunch_duration_minutes?: number
          owner_id?: string
          tolerance_minutes?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_entry_time?: string
          default_exit_time?: string
          default_lunch_end?: string
          default_lunch_start?: string
          gps_enabled?: boolean
          gps_latitude?: number | null
          gps_longitude?: number | null
          gps_radius_meters?: number
          id?: string
          lunch_duration_minutes?: number
          owner_id?: string
          tolerance_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      token_rate_limit: {
        Row: {
          attempts: number
          blocked_until: string | null
          token: string
          window_start: string
        }
        Insert: {
          attempts?: number
          blocked_until?: string | null
          token: string
          window_start?: string
        }
        Update: {
          attempts?: number
          blocked_until?: string | null
          token?: string
          window_start?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      user_themes: {
        Row: {
          background_color: string
          created_at: string
          dark_background_color: string | null
          dark_foreground_color: string | null
          dark_primary_color: string | null
          dark_primary_foreground: string | null
          dark_secondary_color: string | null
          dark_secondary_foreground: string | null
          foreground_color: string
          id: string
          logo_url: string | null
          owner_id: string
          primary_color: string
          primary_foreground: string
          secondary_color: string
          secondary_foreground: string
          updated_at: string
        }
        Insert: {
          background_color?: string
          created_at?: string
          dark_background_color?: string | null
          dark_foreground_color?: string | null
          dark_primary_color?: string | null
          dark_primary_foreground?: string | null
          dark_secondary_color?: string | null
          dark_secondary_foreground?: string | null
          foreground_color?: string
          id?: string
          logo_url?: string | null
          owner_id?: string
          primary_color?: string
          primary_foreground?: string
          secondary_color?: string
          secondary_foreground?: string
          updated_at?: string
        }
        Update: {
          background_color?: string
          created_at?: string
          dark_background_color?: string | null
          dark_foreground_color?: string | null
          dark_primary_color?: string | null
          dark_primary_foreground?: string | null
          dark_secondary_color?: string | null
          dark_secondary_foreground?: string | null
          foreground_color?: string
          id?: string
          logo_url?: string | null
          owner_id?: string
          primary_color?: string
          primary_foreground?: string
          secondary_color?: string
          secondary_foreground?: string
          updated_at?: string
        }
        Relationships: []
      }
      vehicle_types: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          display_order: number
          icon: string | null
          id: string
          name: string
          owner_id: string | null
          slug: string | null
          updated_at: string
          visible_in_portal: boolean
        }
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          name: string
          owner_id?: string | null
          slug?: string | null
          updated_at?: string
          visible_in_portal?: boolean
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          name?: string
          owner_id?: string | null
          slug?: string | null
          updated_at?: string
          visible_in_portal?: boolean
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          brand: string
          client_id: string
          color: string
          created_at: string
          id: string
          model: string
          notes: string | null
          owner_id: string
          plate: string
          updated_at: string
          year: number | null
        }
        Insert: {
          brand: string
          client_id: string
          color: string
          created_at?: string
          id?: string
          model: string
          notes?: string | null
          owner_id?: string
          plate: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          brand?: string
          client_id?: string
          color?: string
          created_at?: string
          id?: string
          model?: string
          notes?: string | null
          owner_id?: string
          plate?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bootstrap_professional_account: {
        Args: { p_email?: string }
        Returns: Json
      }
      cancel_portal_appointment: {
        Args: { p_appointment_id: string; p_phone: string; p_slug: string }
        Returns: Json
      }
      check_appointment_overlap: {
        Args: { p_date: string; p_duration_minutes: number; p_time: string }
        Returns: boolean
      }
      check_ponto_rate_limit: {
        Args: { p_name: string }
        Returns: {
          attempts: number
          blocked_until: string
          is_blocked: boolean
        }[]
      }
      complete_portal_signup: {
        Args: {
          p_birth_date: string
          p_cpf: string
          p_email: string
          p_name: string
          p_phone: string
          p_slug: string
          p_vehicle_brand: string
          p_vehicle_color: string
          p_vehicle_model: string
          p_vehicle_plate: string
        }
        Returns: Json
      }
      create_client_appointment: {
        Args: {
          p_date: string
          p_estimated_value: number
          p_notes?: string
          p_payment_method: string
          p_service_type: string
          p_time: string
          p_vehicle_id?: string
          p_vehicle_type: string
        }
        Returns: string
      }
      create_portal_appointment:
        | {
            Args: {
              p_date: string
              p_email: string
              p_name: string
              p_notes: string
              p_payment_method: string
              p_phone: string
              p_services: string
              p_slug: string
              p_time: string
              p_total_value: number
              p_vehicle_brand: string
              p_vehicle_color: string
              p_vehicle_model: string
              p_vehicle_plate: string
              p_vehicle_type: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_date: string
              p_email: string
              p_force?: boolean
              p_name: string
              p_notes: string
              p_payment_method: string
              p_phone: string
              p_services: string
              p_slug: string
              p_time: string
              p_total_value: number
              p_vehicle_brand: string
              p_vehicle_color: string
              p_vehicle_model: string
              p_vehicle_plate: string
              p_vehicle_type: string
            }
            Returns: Json
          }
      generate_client_access_token: {
        Args: { p_client_id: string; p_expires_in_hours?: number }
        Returns: string
      }
      get_client_from_token: {
        Args: { p_token: string }
        Returns: {
          client_id: string
          client_name: string
          client_phone: string
        }[]
      }
      get_default_portal_slug:
        | { Args: never; Returns: string }
        | { Args: { p_host?: string }; Returns: string }
      get_portal_active_appointments: {
        Args: { p_phone: string; p_slug: string }
        Returns: Json
      }
      get_portal_busy_slots: {
        Args: { p_date: string; p_slug: string }
        Returns: Json
      }
      get_portal_by_slug: { Args: { p_slug: string }; Returns: Json }
      get_portal_overview: { Args: never; Returns: Json }
      get_user_phone: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      lookup_portal_client: {
        Args: { p_phone: string; p_slug: string }
        Returns: Json
      }
      mark_portal_appointments_seen: { Args: never; Returns: undefined }
      reassign_vehicle_type_services: {
        Args: { p_from: string; p_to: string }
        Returns: number
      }
      reset_ponto_rate_limit: { Args: { p_name: string }; Returns: undefined }
      update_client_loyalty_points: {
        Args: { p_client_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "funcionario"
        | "profissional"
        | "cliente_final"
        | "funcionario_ponto"
      time_record_status:
        | "normal"
        | "atraso"
        | "hora_extra"
        | "saida_antecipada"
        | "excedeu_almoco"
      time_record_type: "entrada" | "saida_almoco" | "retorno_almoco" | "saida"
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
      app_role: [
        "admin",
        "funcionario",
        "profissional",
        "cliente_final",
        "funcionario_ponto",
      ],
      time_record_status: [
        "normal",
        "atraso",
        "hora_extra",
        "saida_antecipada",
        "excedeu_almoco",
      ],
      time_record_type: ["entrada", "saida_almoco", "retorno_almoco", "saida"],
    },
  },
} as const
