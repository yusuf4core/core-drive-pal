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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_uses: {
        Row: {
          created_at: string
          id: string
          kind: string
          used_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          used_on: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          used_on?: string
          user_id?: string
        }
        Relationships: []
      }
      badges: {
        Row: {
          code: string
          created_at: string
          family: Database["public"]["Enums"]["badge_family"]
          how: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          family: Database["public"]["Enums"]["badge_family"]
          how: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          family?: Database["public"]["Enums"]["badge_family"]
          how?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          blocked_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      body_measurements: {
        Row: {
          body_fat_pct: number | null
          created_at: string
          id: string
          measured_on: string
          muscle_pct: number | null
          source: string
          updated_at: string
          user_id: string
          waist_cm: number | null
        }
        ComputedFields: never
        Insert: {
          body_fat_pct?: number | null
          created_at?: string
          id?: string
          measured_on: string
          muscle_pct?: number | null
          source?: string
          updated_at?: string
          user_id: string
          waist_cm?: number | null
        }
        Update: {
          body_fat_pct?: number | null
          created_at?: string
          id?: string
          measured_on?: string
          muscle_pct?: number | null
          source?: string
          updated_at?: string
          user_id?: string
          waist_cm?: number | null
        }
        Relationships: []
      }
      bug_reports: {
        Row: {
          app_version: string | null
          body: string
          build: string | null
          created_at: string
          device: string | null
          emailed_at: string | null
          id: string
          kind: string
          os: string | null
          screen: string | null
          screenshot_path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          body: string
          build?: string | null
          created_at?: string
          device?: string | null
          emailed_at?: string | null
          id?: string
          kind: string
          os?: string | null
          screen?: string | null
          screenshot_path?: string | null
          user_id?: string
        }
        Update: {
          app_version?: string | null
          body?: string
          build?: string | null
          created_at?: string
          device?: string | null
          emailed_at?: string | null
          id?: string
          kind?: string
          os?: string | null
          screen?: string | null
          screenshot_path?: string | null
          user_id?: string
        }
        Relationships: []
      }
      calorie_adjustments: {
        Row: {
          adjusted_on: string
          created_at: string
          id: string
          kcal: number
          message: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adjusted_on: string
          created_at?: string
          id?: string
          kcal: number
          message: string
          user_id: string
        }
        Update: {
          adjusted_on?: string
          created_at?: string
          id?: string
          kcal?: number
          message?: string
          user_id?: string
        }
        Relationships: []
      }
      cardio_sessions: {
        Row: {
          activity: string
          avg_hr: number
          avg_pace_sec_km: number
          calories: number
          created_at: string
          distance_km: number
          duration_sec: number
          elevation_gain_m: number | null
          external_id: string | null
          heart_rate_zones: number[]
          id: string
          max_hr: number
          performed_on: string
          route: NonNullable<Json>
          source: Database["public"]["Enums"]["cardio_source"]
          splits: NonNullable<Json>
          started_at: string | null
          steps: number
          tracking_type: Database["public"]["Enums"]["cardio_tracking_type"]
          updated_at: string
          user_id: string
          workout_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity?: string
          avg_hr?: number
          avg_pace_sec_km?: number
          calories?: number
          created_at?: string
          distance_km?: number
          duration_sec: number
          elevation_gain_m?: number | null
          external_id?: string | null
          heart_rate_zones?: number[]
          id?: string
          max_hr?: number
          performed_on: string
          route?: NonNullable<Json>
          source?: Database["public"]["Enums"]["cardio_source"]
          splits?: NonNullable<Json>
          started_at?: string | null
          steps?: number
          tracking_type: Database["public"]["Enums"]["cardio_tracking_type"]
          updated_at?: string
          user_id: string
          workout_id?: string | null
        }
        Update: {
          activity?: string
          avg_hr?: number
          avg_pace_sec_km?: number
          calories?: number
          created_at?: string
          distance_km?: number
          duration_sec?: number
          elevation_gain_m?: number | null
          external_id?: string | null
          heart_rate_zones?: number[]
          id?: string
          max_hr?: number
          performed_on?: string
          route?: NonNullable<Json>
          source?: Database["public"]["Enums"]["cardio_source"]
          splits?: NonNullable<Json>
          started_at?: string | null
          steps?: number
          tracking_type?: Database["public"]["Enums"]["cardio_tracking_type"]
          updated_at?: string
          user_id?: string
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cardio_sessions_workout_owner_fkey"
            columns: ["workout_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      challenge_members: {
        Row: {
          challenge_id: string
          finished_at: string | null
          joined_at: string
          progress: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_id: string
          finished_at?: string | null
          joined_at?: string
          progress?: number
          status?: string
          user_id: string
        }
        Update: {
          challenge_id?: string
          finished_at?: string | null
          joined_at?: string
          progress?: number
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_members_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          challenge: string
          created_at: string
          created_by: string | null
          ends_on: string
          group_id: string | null
          id: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          challenge: string
          created_at?: string
          created_by?: string | null
          ends_on: string
          group_id?: string | null
          id?: string
          starts_on: string
        }
        Update: {
          challenge?: string
          created_at?: string
          created_by?: string | null
          ends_on?: string
          group_id?: string | null
          id?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenges_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_members: {
        Row: {
          chat_id: string
          hidden_at: string | null
          joined_at: string
          last_read_at: string | null
          muted: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          hidden_at?: string | null
          joined_at?: string
          last_read_at?: string | null
          muted?: boolean
          user_id: string
        }
        Update: {
          chat_id?: string
          hidden_at?: string | null
          joined_at?: string
          last_read_at?: string | null
          muted?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_members_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          created_at: string
          group_id: string | null
          high_id: string | null
          id: string
          kind: string
          last_message_at: string | null
          low_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id?: string | null
          high_id?: string | null
          id?: string
          kind: string
          last_message_at?: string | null
          low_id?: string | null
        }
        Update: {
          created_at?: string
          group_id?: string | null
          high_id?: string | null
          id?: string
          kind?: string
          last_message_at?: string | null
          low_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chats_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_messages: {
        Row: {
          applied: NonNullable<Json>
          body: string
          created_at: string
          id: string
          plan_changes: NonNullable<Json>
          role: string
          support: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          applied?: NonNullable<Json>
          body: string
          created_at?: string
          id?: string
          plan_changes?: NonNullable<Json>
          role: string
          support?: string | null
          user_id: string
        }
        Update: {
          applied?: NonNullable<Json>
          body?: string
          created_at?: string
          id?: string
          plan_changes?: NonNullable<Json>
          role?: string
          support?: string | null
          user_id?: string
        }
        Relationships: []
      }
      consents: {
        Row: {
          created_at: string
          granted: boolean
          id: string
          kind: Database["public"]["Enums"]["consent_kind"]
          policy_version: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted: boolean
          id?: string
          kind: Database["public"]["Enums"]["consent_kind"]
          policy_version?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted?: boolean
          id?: string
          kind?: Database["public"]["Enums"]["consent_kind"]
          policy_version?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      custom_exercises: {
        Row: {
          created_at: string
          cues: string[]
          equipment: string
          id: string
          kind: Database["public"]["Enums"]["custom_exercise_kind"]
          name: string
          primary_muscles: string[]
          secondary_muscles: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cues?: string[]
          equipment: string
          id?: string
          kind?: Database["public"]["Enums"]["custom_exercise_kind"]
          name: string
          primary_muscles: string[]
          secondary_muscles?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          cues?: string[]
          equipment?: string
          id?: string
          kind?: Database["public"]["Enums"]["custom_exercise_kind"]
          name?: string
          primary_muscles?: string[]
          secondary_muscles?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_health: {
        Row: {
          active_kcal: number | null
          created_at: string
          day: string
          hrv_ms: number | null
          id: string
          resting_hr: number | null
          source: string
          steps: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_kcal?: number | null
          created_at?: string
          day: string
          hrv_ms?: number | null
          id?: string
          resting_hr?: number | null
          source: string
          steps?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active_kcal?: number | null
          created_at?: string
          day?: string
          hrv_ms?: number | null
          id?: string
          resting_hr?: number | null
          source?: string
          steps?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_progress: {
        Row: {
          created_at: string
          day: string
          energy_pct: number
          hydration_pct: number
          id: string
          performance_pct: number
          recovery_pct: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          energy_pct?: number
          hydration_pct?: number
          id?: string
          performance_pct?: number
          recovery_pct?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          energy_pct?: number
          hydration_pct?: number
          id?: string
          performance_pct?: number
          recovery_pct?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      devices: {
        Row: {
          app_version: string | null
          created_at: string
          id: string
          last_seen_at: string
          platform: Database["public"]["Enums"]["device_platform"]
          push_token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          created_at?: string
          id?: string
          last_seen_at?: string
          platform: Database["public"]["Enums"]["device_platform"]
          push_token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: Database["public"]["Enums"]["device_platform"]
          push_token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      error_logs: {
        Row: {
          app_version: string | null
          context: Json | null
          created_at: string
          id: string
          message: string
          platform: Database["public"]["Enums"]["device_platform"] | null
          route: string | null
          stack: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          context?: Json | null
          created_at?: string
          id?: string
          message: string
          platform?: Database["public"]["Enums"]["device_platform"] | null
          route?: string | null
          stack?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          context?: Json | null
          created_at?: string
          id?: string
          message?: string
          platform?: Database["public"]["Enums"]["device_platform"] | null
          route?: string | null
          stack?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      exercise_muscles: {
        Row: {
          created_at: string
          custom_exercise_id: string | null
          exercise_id: string
          id: string
          region: Database["public"]["Enums"]["muscle_region"]
          user_id: string | null
          weight: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_exercise_id?: string | null
          exercise_id: string
          id?: string
          region: Database["public"]["Enums"]["muscle_region"]
          user_id?: string | null
          weight: number
        }
        Update: {
          created_at?: string
          custom_exercise_id?: string | null
          exercise_id?: string
          id?: string
          region?: Database["public"]["Enums"]["muscle_region"]
          user_id?: string | null
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "exercise_muscles_custom_exercise_id_fkey"
            columns: ["custom_exercise_id"]
            isOneToOne: false
            referencedRelation: "custom_exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          comment: string
          context: Json | null
          correct: boolean | null
          created_at: string
          food_name: string | null
          id: string
          kind: Database["public"]["Enums"]["feedback_kind"]
          score: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string
          context?: Json | null
          correct?: boolean | null
          created_at?: string
          food_name?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["feedback_kind"]
          score?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string
          context?: Json | null
          correct?: boolean | null
          created_at?: string
          food_name?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["feedback_kind"]
          score?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      food_logs: {
        Row: {
          amount: number | null
          brand: string | null
          caffeine: number
          carbs: number
          created_at: string
          creatine: number
          edited: boolean
          fat: number
          fibre: number
          food_id: string | null
          id: string
          kcal: number
          kind: Database["public"]["Enums"]["food_kind"]
          logged_on: string
          logged_time: string
          meal: Database["public"]["Enums"]["meal_type"]
          name: string
          points: number
          potassium: number
          protein: number
          qty: number
          sat_fat: number
          serving_grams: number | null
          serving_label: string
          sku: string | null
          sodium: number
          source: Database["public"]["Enums"]["log_source"]
          sugar: number
          unit: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          brand?: string | null
          caffeine?: number
          carbs?: number
          created_at?: string
          creatine?: number
          edited?: boolean
          fat?: number
          fibre?: number
          food_id?: string | null
          id?: string
          kcal?: number
          kind?: Database["public"]["Enums"]["food_kind"]
          logged_on: string
          logged_time: string
          meal: Database["public"]["Enums"]["meal_type"]
          name: string
          points?: number
          potassium?: number
          protein?: number
          qty?: number
          sat_fat?: number
          serving_grams?: number | null
          serving_label: string
          sku?: string | null
          sodium?: number
          source?: Database["public"]["Enums"]["log_source"]
          sugar?: number
          unit?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number | null
          brand?: string | null
          caffeine?: number
          carbs?: number
          created_at?: string
          creatine?: number
          edited?: boolean
          fat?: number
          fibre?: number
          food_id?: string | null
          id?: string
          kcal?: number
          kind?: Database["public"]["Enums"]["food_kind"]
          logged_on?: string
          logged_time?: string
          meal?: Database["public"]["Enums"]["meal_type"]
          name?: string
          points?: number
          potassium?: number
          protein?: number
          qty?: number
          sat_fat?: number
          serving_grams?: number | null
          serving_label?: string
          sku?: string | null
          sodium?: number
          source?: Database["public"]["Enums"]["log_source"]
          sugar?: number
          unit?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      foods: {
        Row: {
          barcode: string | null
          brand: string | null
          created_at: string
          id: string
          name: string
          per_100g: NonNullable<Json>
          serving_grams: number
          serving_label: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          brand?: string | null
          created_at?: string
          id: string
          name: string
          per_100g: NonNullable<Json>
          serving_grams: number
          serving_label: string
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          brand?: string | null
          created_at?: string
          id?: string
          name?: string
          per_100g?: NonNullable<Json>
          serving_grams?: number
          serving_label?: string
          updated_at?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          accepted_at: string | null
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
        }
        Relationships: []
      }
      fuel_waitlist: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      game_state: {
        Row: {
          active_days: number
          best_streak: number
          created_at: string
          freeze_earn_progress: number
          freezes: number
          id: string
          league_tier: Database["public"]["Enums"]["league_tier"]
          level: number
          milestone_days: number
          streak_days: number
          streak_last_secured_on: string | null
          synced_at: string | null
          updated_at: string
          user_id: string
          week_key: string | null
          weekly_xp: number
          xp: number
        }
        ComputedFields: never
        Insert: {
          active_days?: number
          best_streak?: number
          created_at?: string
          freeze_earn_progress?: number
          freezes?: number
          id?: string
          league_tier?: Database["public"]["Enums"]["league_tier"]
          level?: number
          milestone_days?: number
          streak_days?: number
          streak_last_secured_on?: string | null
          synced_at?: string | null
          updated_at?: string
          user_id: string
          week_key?: string | null
          weekly_xp?: number
          xp?: number
        }
        Update: {
          active_days?: number
          best_streak?: number
          created_at?: string
          freeze_earn_progress?: number
          freezes?: number
          id?: string
          league_tier?: Database["public"]["Enums"]["league_tier"]
          level?: number
          milestone_days?: number
          streak_days?: number
          streak_last_secured_on?: string | null
          synced_at?: string | null
          updated_at?: string
          user_id?: string
          week_key?: string | null
          weekly_xp?: number
          xp?: number
        }
        Relationships: []
      }
      group_invites: {
        Row: {
          created_at: string
          from_id: string
          group_id: string
          id: string
          to_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_id: string
          group_id: string
          id?: string
          to_id: string
        }
        Update: {
          created_at?: string
          from_id?: string
          group_id?: string
          id?: string
          to_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_invites_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_leader_awards: {
        Row: {
          created_at: string
          group_id: string
          group_name: string
          id: string
          user_id: string | null
          window_end: string
          window_start: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          group_name?: string
          id?: string
          user_id?: string | null
          window_end: string
          window_start: string
          xp?: number
        }
        Update: {
          created_at?: string
          group_id?: string
          group_name?: string
          id?: string
          user_id?: string | null
          window_end?: string
          window_start?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "group_leader_awards_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          colour: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          invite_code: string
          moderation: string
          name: string
          removed_at: string | null
        }
        ComputedFields: never
        Insert: {
          colour?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          invite_code: string
          moderation?: string
          name: string
          removed_at?: string | null
        }
        Update: {
          colour?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          invite_code?: string
          moderation?: string
          name?: string
          removed_at?: string | null
        }
        Relationships: []
      }
      health_connections: {
        Row: {
          connected_at: string
          created_at: string
          external_user_id: string | null
          id: string
          last_error: string | null
          last_synced_at: string | null
          provider: string
          scopes: string[]
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string
          created_at?: string
          external_user_id?: string | null
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          provider: string
          scopes?: string[]
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connected_at?: string
          created_at?: string
          external_user_id?: string | null
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          provider?: string
          scopes?: string[]
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      health_tokens: {
        Row: {
          access_token: string
          expires_at: string | null
          provider: string
          refresh_token: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          expires_at?: string | null
          provider: string
          refresh_token?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          expires_at?: string | null
          provider?: string
          refresh_token?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      held_items: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          kind: string
          last_at: string
          reasons: string[]
          repeats: number
          status: string
          support: boolean
          target_id: string | null
          urgent: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          kind: string
          last_at?: string
          reasons?: string[]
          repeats?: number
          status?: string
          support?: boolean
          target_id?: string | null
          urgent?: boolean
          user_id?: string | null
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          kind?: string
          last_at?: string
          reasons?: string[]
          repeats?: number
          status?: string
          support?: boolean
          target_id?: string | null
          urgent?: boolean
          user_id?: string | null
        }
        Relationships: []
      }
      hidden_items: {
        Row: {
          comment_id: string | null
          created_at: string
          id: string
          message_id: string | null
          post_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id?: string | null
          created_at?: string
          id?: string
          message_id?: string | null
          post_id?: string | null
          user_id?: string
        }
        Update: {
          comment_id?: string | null
          created_at?: string
          id?: string
          message_id?: string | null
          post_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hidden_items_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hidden_items_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hidden_items_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      known_lifts: {
        Row: {
          created_at: string
          entered_on: string
          exercise_id: string | null
          id: string
          lift: string
          reps: number
          user_id: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entered_on?: string
          exercise_id?: string | null
          id?: string
          lift: string
          reps: number
          user_id: string
          weight_kg: number
        }
        Update: {
          created_at?: string
          entered_on?: string
          exercise_id?: string | null
          id?: string
          lift?: string
          reps?: number
          user_id?: string
          weight_kg?: number
        }
        Relationships: []
      }
      league_members: {
        Row: {
          created_at: string
          id: string
          league_id: string
          outcome: Database["public"]["Enums"]["league_outcome"] | null
          points_won: number
          rank: number | null
          reached_at: string
          updated_at: string
          user_id: string
          weekly_xp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id: string
          outcome?: Database["public"]["Enums"]["league_outcome"] | null
          points_won?: number
          rank?: number | null
          reached_at?: string
          updated_at?: string
          user_id: string
          weekly_xp?: number
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string
          outcome?: Database["public"]["Enums"]["league_outcome"] | null
          points_won?: number
          rank?: number | null
          reached_at?: string
          updated_at?: string
          user_id?: string
          weekly_xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "league_members_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      leagues: {
        Row: {
          closed_at: string | null
          created_at: string
          ends_at: string
          id: string
          starts_at: string
          tier: Database["public"]["Enums"]["league_tier"]
          updated_at: string
          week_key: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          ends_at: string
          id?: string
          starts_at: string
          tier: Database["public"]["Enums"]["league_tier"]
          updated_at?: string
          week_key: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          ends_at?: string
          id?: string
          starts_at?: string
          tier?: Database["public"]["Enums"]["league_tier"]
          updated_at?: string
          week_key?: string
        }
        Relationships: []
      }
      member_warnings: {
        Row: {
          created_at: string
          id: string
          reason: string
          seen_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason?: string
          seen_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          seen_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      message_reactions: {
        Row: {
          created_at: string
          message_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
          reaction: string
          user_id?: string
        }
        Update: {
          created_at?: string
          message_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          chat_id: string
          created_at: string
          id: string
          kind: string
          moderation: string
          removed_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          chat_id: string
          created_at?: string
          id?: string
          kind?: string
          moderation?: string
          removed_at?: string | null
          user_id?: string | null
        }
        Update: {
          body?: string
          chat_id?: string
          created_at?: string
          id?: string
          kind?: string
          moderation?: string
          removed_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_actions: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          id: string
          item_id: string
          member_id: string | null
          note: string
          source: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          id?: string
          item_id: string
          member_id?: string | null
          note?: string
          source: string
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          id?: string
          item_id?: string
          member_id?: string | null
          note?: string
          source?: string
        }
        Relationships: []
      }
      muscle_levels: {
        Row: {
          basis: string
          id: string
          level: string | null
          region: Database["public"]["Enums"]["muscle_region"]
          score: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          basis: string
          id?: string
          level?: string | null
          region: Database["public"]["Enums"]["muscle_region"]
          score?: number
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          basis?: string
          id?: string
          level?: string | null
          region?: Database["public"]["Enums"]["muscle_region"]
          score?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      music_preferences: {
        Row: {
          id: string
          playlist_id: string
          provider: string
          session_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          playlist_id: string
          provider: string
          session_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          playlist_id?: string
          provider?: string
          session_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_queue: {
        Row: {
          created_at: string
          decided_at: string | null
          id: string
          kind: string
          leased_until: string | null
          local_test: boolean
          payload: NonNullable<Json>
          reason: string | null
          send_after: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          id?: string
          kind: string
          leased_until?: string | null
          local_test?: boolean
          payload?: NonNullable<Json>
          reason?: string | null
          send_after?: string | null
          state?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          id?: string
          kind?: string
          leased_until?: string | null
          local_test?: boolean
          payload?: NonNullable<Json>
          reason?: string | null
          send_after?: string | null
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_settings: {
        Row: {
          challenges: boolean
          coach: boolean
          coach_digest: boolean
          coach_paused_until: string | null
          coach_session: boolean
          coach_session_time: string | null
          coach_streak: boolean
          created_at: string
          friend_requests: boolean
          fuel: boolean
          id: string
          league_results: boolean
          likes_comments: boolean
          morning_digest: boolean
          morning_digest_time: string
          offers: boolean
          quiet_hours_enabled: boolean
          quiet_hours_end: string
          quiet_hours_start: string
          recaps: boolean
          rewards: boolean
          session_reminders: boolean
          social: boolean
          social_chosen: boolean
          squad_activity: boolean
          squad_messages: boolean
          streak_at_risk: boolean
          training: boolean
          updated_at: string
          user_id: string
          weekly_checkin: boolean
        }
        ComputedFields: never
        Insert: {
          challenges?: boolean
          coach?: boolean
          coach_digest?: boolean
          coach_paused_until?: string | null
          coach_session?: boolean
          coach_session_time?: string | null
          coach_streak?: boolean
          created_at?: string
          friend_requests?: boolean
          fuel?: boolean
          id?: string
          league_results?: boolean
          likes_comments?: boolean
          morning_digest?: boolean
          morning_digest_time?: string
          offers?: boolean
          quiet_hours_enabled?: boolean
          quiet_hours_end?: string
          quiet_hours_start?: string
          recaps?: boolean
          rewards?: boolean
          session_reminders?: boolean
          social?: boolean
          social_chosen?: boolean
          squad_activity?: boolean
          squad_messages?: boolean
          streak_at_risk?: boolean
          training?: boolean
          updated_at?: string
          user_id: string
          weekly_checkin?: boolean
        }
        Update: {
          challenges?: boolean
          coach?: boolean
          coach_digest?: boolean
          coach_paused_until?: string | null
          coach_session?: boolean
          coach_session_time?: string | null
          coach_streak?: boolean
          created_at?: string
          friend_requests?: boolean
          fuel?: boolean
          id?: string
          league_results?: boolean
          likes_comments?: boolean
          morning_digest?: boolean
          morning_digest_time?: string
          offers?: boolean
          quiet_hours_enabled?: boolean
          quiet_hours_end?: string
          quiet_hours_start?: string
          recaps?: boolean
          rewards?: boolean
          session_reminders?: boolean
          social?: boolean
          social_chosen?: boolean
          squad_activity?: boolean
          squad_messages?: boolean
          streak_at_risk?: boolean
          training?: boolean
          updated_at?: string
          user_id?: string
          weekly_checkin?: boolean
        }
        Relationships: []
      }
      nudges: {
        Row: {
          created_at: string
          id: string
          to_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          to_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          to_id?: string
          user_id?: string
        }
        Relationships: []
      }
      oauth_states: {
        Row: {
          created_at: string
          provider: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          provider: string
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          provider?: string
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      one_on_one_scores: {
        Row: {
          one_on_one_id: string
          score: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          one_on_one_id: string
          score?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          one_on_one_id?: string
          score?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "one_on_one_scores_one_on_one_id_fkey"
            columns: ["one_on_one_id"]
            isOneToOne: false
            referencedRelation: "one_on_ones"
            referencedColumns: ["id"]
          },
        ]
      }
      one_on_ones: {
        Row: {
          accepted_at: string | null
          challenger_id: string
          created_at: string
          ended_at: string | null
          ends_on: string | null
          expires_at: string
          halfway_at: string | null
          id: string
          metric: string
          opponent_id: string
          settled_at: string | null
          starts_on: string | null
          status: string
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          challenger_id: string
          created_at?: string
          ended_at?: string | null
          ends_on?: string | null
          expires_at?: string
          halfway_at?: string | null
          id?: string
          metric: string
          opponent_id: string
          settled_at?: string | null
          starts_on?: string | null
          status?: string
          winner_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          challenger_id?: string
          created_at?: string
          ended_at?: string | null
          ends_on?: string | null
          expires_at?: string
          halfway_at?: string | null
          id?: string
          metric?: string
          opponent_id?: string
          settled_at?: string | null
          starts_on?: string | null
          status?: string
          winner_id?: string | null
        }
        Relationships: []
      }
      personal_records: {
        Row: {
          achieved_on: string
          created_at: string
          exercise_id: string
          id: string
          metric: Database["public"]["Enums"]["progress_metric"]
          reps: number | null
          updated_at: string
          user_id: string
          value: number
          workout_id: string | null
        }
        ComputedFields: never
        Insert: {
          achieved_on: string
          created_at?: string
          exercise_id: string
          id?: string
          metric: Database["public"]["Enums"]["progress_metric"]
          reps?: number | null
          updated_at?: string
          user_id: string
          value: number
          workout_id?: string | null
        }
        Update: {
          achieved_on?: string
          created_at?: string
          exercise_id?: string
          id?: string
          metric?: Database["public"]["Enums"]["progress_metric"]
          reps?: number | null
          updated_at?: string
          user_id?: string
          value?: number
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "personal_records_workout_owner_fkey"
            columns: ["workout_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      plan_checkins: {
        Row: {
          change_kcal: number | null
          created_at: string
          decision: string
          estimate_kcal: number | null
          id: string
          kind: string
          reason: string
          user_id: string
          week_of: string
        }
        ComputedFields: never
        Insert: {
          change_kcal?: number | null
          created_at?: string
          decision: string
          estimate_kcal?: number | null
          id?: string
          kind: string
          reason: string
          user_id: string
          week_of: string
        }
        Update: {
          change_kcal?: number | null
          created_at?: string
          decision?: string
          estimate_kcal?: number | null
          id?: string
          kind?: string
          reason?: string
          user_id?: string
          week_of?: string
        }
        Relationships: []
      }
      plan_exercises: {
        Row: {
          alternatives: string[]
          created_at: string
          exercise_id: string
          id: string
          is_lower: boolean
          name: string
          position: number
          reps: string
          rest_sec: number
          session_id: string
          sets: number
          target_rpe: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alternatives?: string[]
          created_at?: string
          exercise_id: string
          id?: string
          is_lower?: boolean
          name: string
          position: number
          reps: string
          rest_sec: number
          session_id: string
          sets: number
          target_rpe: number
          updated_at?: string
          user_id: string
        }
        Update: {
          alternatives?: string[]
          created_at?: string
          exercise_id?: string
          id?: string
          is_lower?: boolean
          name?: string
          position?: number
          reps?: string
          rest_sec?: number
          session_id?: string
          sets?: number
          target_rpe?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_exercises_session_owner_fkey"
            columns: ["session_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plan_sessions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      plan_sessions: {
        Row: {
          created_at: string
          day_id: string
          day_label: string
          est_minutes: number
          id: string
          load: Database["public"]["Enums"]["session_load"]
          plan_id: string
          position: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_id: string
          day_label: string
          est_minutes?: number
          id?: string
          load?: Database["public"]["Enums"]["session_load"]
          plan_id: string
          position: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_id?: string
          day_label?: string
          est_minutes?: number
          id?: string
          load?: Database["public"]["Enums"]["session_load"]
          plan_id?: string
          position?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_sessions_plan_owner_fkey"
            columns: ["plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      plus_entitlements: {
        Row: {
          active: boolean
          period_end: string | null
          product: string | null
          store: string | null
          updated_at: string
          user_id: string
          will_renew: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          period_end?: string | null
          product?: string | null
          store?: string | null
          updated_at?: string
          user_id: string
          will_renew?: boolean
        }
        Update: {
          active?: boolean
          period_end?: string | null
          product?: string | null
          store?: string | null
          updated_at?: string
          user_id?: string
          will_renew?: boolean
        }
        Relationships: []
      }
      plus_events: {
        Row: {
          currency: string | null
          event_at: string
          event_id: string
          period_end: string | null
          price: number | null
          product: string | null
          received_at: string
          store: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          currency?: string | null
          event_at: string
          event_id: string
          period_end?: string | null
          price?: number | null
          product?: string | null
          received_at?: string
          store?: string | null
          type: string
          user_id: string
        }
        Update: {
          currency?: string | null
          event_at?: string
          event_id?: string
          period_end?: string | null
          price?: number | null
          product?: string | null
          received_at?: string
          store?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      plus_purchase_records: {
        Row: {
          copy_version: string
          created_at: string
          currency: string | null
          id: string
          price: number | null
          price_shown: string
          product: string
          store: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          copy_version: string
          created_at?: string
          currency?: string | null
          id?: string
          price?: number | null
          price_shown: string
          product: string
          store: string
          user_id: string
        }
        Update: {
          copy_version?: string
          created_at?: string
          currency?: string | null
          id?: string
          price?: number | null
          price_shown?: string
          product?: string
          store?: string
          user_id?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          created_at: string
          days_per_week: number
          deload_every: number
          details: Json | null
          event_date: string | null
          goal: Database["public"]["Enums"]["goal_type"]
          goal_type: Database["public"]["Enums"]["event_goal"] | null
          id: string
          is_active: boolean
          name: string
          phase: Database["public"]["Enums"]["plan_phase"] | null
          preferences: Json | null
          programme_id: string
          source: Database["public"]["Enums"]["plan_source"]
          split: Database["public"]["Enums"]["plan_split"] | null
          summary: string
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days_per_week: number
          deload_every?: number
          details?: Json | null
          event_date?: string | null
          goal: Database["public"]["Enums"]["goal_type"]
          goal_type?: Database["public"]["Enums"]["event_goal"] | null
          id?: string
          is_active?: boolean
          name: string
          phase?: Database["public"]["Enums"]["plan_phase"] | null
          preferences?: Json | null
          programme_id: string
          source: Database["public"]["Enums"]["plan_source"]
          split?: Database["public"]["Enums"]["plan_split"] | null
          summary?: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          created_at?: string
          days_per_week?: number
          deload_every?: number
          details?: Json | null
          event_date?: string | null
          goal?: Database["public"]["Enums"]["goal_type"]
          goal_type?: Database["public"]["Enums"]["event_goal"] | null
          id?: string
          is_active?: boolean
          name?: string
          phase?: Database["public"]["Enums"]["plan_phase"] | null
          preferences?: Json | null
          programme_id?: string
          source?: Database["public"]["Enums"]["plan_source"]
          split?: Database["public"]["Enums"]["plan_split"] | null
          summary?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      post_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          moderation: string
          post_id: string
          removed_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          moderation?: string
          post_id: string
          removed_at?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          moderation?: string
          post_id?: string
          removed_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_photos: {
        Row: {
          created_at: string
          height: number
          id: string
          moderation: string
          path: string
          position: number
          post_id: string
          user_id: string
          width: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          height: number
          id?: string
          moderation?: string
          path: string
          position: number
          post_id: string
          user_id: string
          width: number
        }
        Update: {
          created_at?: string
          height?: number
          id?: string
          moderation?: string
          path?: string
          position?: number
          post_id?: string
          user_id?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "post_photos_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          caption: string
          created_at: string
          id: string
          moderation: string
          removed_at: string | null
          title: string
          user_id: string
          visibility: string
          workout: NonNullable<Json>
          workout_id: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string
          created_at?: string
          id?: string
          moderation?: string
          removed_at?: string | null
          title: string
          user_id: string
          visibility?: string
          workout: NonNullable<Json>
          workout_id?: string | null
        }
        Update: {
          caption?: string
          created_at?: string
          id?: string
          moderation?: string
          removed_at?: string | null
          title?: string
          user_id?: string
          visibility?: string
          workout?: NonNullable<Json>
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          activity: Database["public"]["Enums"]["activity_level"] | null
          age_band: Database["public"]["Enums"]["age_band"]
          avatar_path: string | null
          avatar_status: Database["public"]["Enums"]["avatar_status"]
          bio: string | null
          body_fat_pct: number | null
          body_response: string | null
          created_at: string
          date_of_birth: string
          diet: Database["public"]["Enums"]["diet_type"] | null
          equipment: Database["public"]["Enums"]["equipment_access"] | null
          experience: Database["public"]["Enums"]["experience_level"] | null
          first_name: string
          friend_code: string
          goal: Database["public"]["Enums"]["goal_type"] | null
          height_cm: number | null
          id: string
          kcal_adjust: number
          play_fair_at: string | null
          sex: Database["public"]["Enums"]["sex"] | null
          target_date: string | null
          target_weight_kg: number | null
          time_zone: string
          time_zones: NonNullable<Json>
          training_days: number | null
          units: Database["public"]["Enums"]["unit_system"]
          updated_at: string
          username: string | null
          username_changed_at: string | null
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          activity?: Database["public"]["Enums"]["activity_level"] | null
          age_band: Database["public"]["Enums"]["age_band"]
          avatar_path?: string | null
          avatar_status?: Database["public"]["Enums"]["avatar_status"]
          bio?: string | null
          body_fat_pct?: number | null
          body_response?: string | null
          created_at?: string
          date_of_birth: string
          diet?: Database["public"]["Enums"]["diet_type"] | null
          equipment?: Database["public"]["Enums"]["equipment_access"] | null
          experience?: Database["public"]["Enums"]["experience_level"] | null
          first_name?: string
          friend_code: string
          goal?: Database["public"]["Enums"]["goal_type"] | null
          height_cm?: number | null
          id: string
          kcal_adjust?: number
          play_fair_at?: string | null
          sex?: Database["public"]["Enums"]["sex"] | null
          target_date?: string | null
          target_weight_kg?: number | null
          time_zone?: string
          time_zones?: NonNullable<Json>
          training_days?: number | null
          units?: Database["public"]["Enums"]["unit_system"]
          updated_at?: string
          username?: string | null
          username_changed_at?: string | null
          weight_kg?: number | null
        }
        Update: {
          activity?: Database["public"]["Enums"]["activity_level"] | null
          age_band?: Database["public"]["Enums"]["age_band"]
          avatar_path?: string | null
          avatar_status?: Database["public"]["Enums"]["avatar_status"]
          bio?: string | null
          body_fat_pct?: number | null
          body_response?: string | null
          created_at?: string
          date_of_birth?: string
          diet?: Database["public"]["Enums"]["diet_type"] | null
          equipment?: Database["public"]["Enums"]["equipment_access"] | null
          experience?: Database["public"]["Enums"]["experience_level"] | null
          first_name?: string
          friend_code?: string
          goal?: Database["public"]["Enums"]["goal_type"] | null
          height_cm?: number | null
          id?: string
          kcal_adjust?: number
          play_fair_at?: string | null
          sex?: Database["public"]["Enums"]["sex"] | null
          target_date?: string | null
          target_weight_kg?: number | null
          time_zone?: string
          time_zones?: NonNullable<Json>
          training_days?: number | null
          units?: Database["public"]["Enums"]["unit_system"]
          updated_at?: string
          username?: string | null
          username_changed_at?: string | null
          weight_kg?: number | null
        }
        Relationships: []
      }
      progress_photos: {
        Row: {
          bodyweight_kg: number | null
          created_at: string
          id: string
          local_only: boolean
          pose: string
          storage_path: string | null
          taken_at: string
          taken_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bodyweight_kg?: number | null
          created_at?: string
          id?: string
          local_only?: boolean
          pose: string
          storage_path?: string | null
          taken_at?: string
          taken_on: string
          user_id: string
        }
        Update: {
          bodyweight_kg?: number | null
          created_at?: string
          id?: string
          local_only?: boolean
          pose?: string
          storage_path?: string | null
          taken_at?: string
          taken_on?: string
          user_id?: string
        }
        Relationships: []
      }
      push_messages: {
        Row: {
          attempts: number
          body: string
          created_at: string
          device_id: string
          error: string | null
          id: string
          link: string
          next_attempt_at: string
          queue_id: string
          receipt_checked_at: string | null
          sent_at: string | null
          state: string
          ticket_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          created_at?: string
          device_id: string
          error?: string | null
          id?: string
          link: string
          next_attempt_at?: string
          queue_id: string
          receipt_checked_at?: string | null
          sent_at?: string | null
          state?: string
          ticket_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          attempts?: number
          body?: string
          created_at?: string
          device_id?: string
          error?: string | null
          id?: string
          link?: string
          next_attempt_at?: string
          queue_id?: string
          receipt_checked_at?: string | null
          sent_at?: string | null
          state?: string
          ticket_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_messages_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_messages_queue_id_fkey"
            columns: ["queue_id"]
            isOneToOne: false
            referencedRelation: "notification_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          kind: string
          note: string
          reason: string
          reported_id: string | null
          status: string
          subject_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          kind: string
          note?: string
          reason: string
          reported_id?: string | null
          status?: string
          subject_id: string
          user_id?: string | null
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          kind?: string
          note?: string
          reason?: string
          reported_id?: string | null
          status?: string
          subject_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      route_uses: {
        Row: {
          created_at: string
          id: string
          used_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          used_on: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          used_on?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_foods: {
        Row: {
          barcode: string | null
          based_on: string | null
          brand: string | null
          created_at: string
          id: string
          name: string
          per_100g: NonNullable<Json>
          per_serving: Json | null
          serving_grams: number
          serving_label: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          based_on?: string | null
          brand?: string | null
          created_at?: string
          id?: string
          name: string
          per_100g: NonNullable<Json>
          per_serving?: Json | null
          serving_grams: number
          serving_label: string
          updated_at?: string
          user_id: string
        }
        Update: {
          barcode?: string | null
          based_on?: string | null
          brand?: string | null
          created_at?: string
          id?: string
          name?: string
          per_100g?: NonNullable<Json>
          per_serving?: Json | null
          serving_grams?: number
          serving_label?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_meals: {
        Row: {
          created_at: string
          id: string
          items: NonNullable<Json>
          meal: Database["public"]["Enums"]["meal_type"] | null
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          items?: NonNullable<Json>
          meal?: Database["public"]["Enums"]["meal_type"] | null
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          items?: NonNullable<Json>
          meal?: Database["public"]["Enums"]["meal_type"] | null
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      session_feedback: {
        Row: {
          created_at: string
          day_id: string
          feedback_on: string
          feeling: Database["public"]["Enums"]["session_feeling"]
          id: string
          pain_exercise_id: string | null
          updated_at: string
          user_id: string
          workout_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_id: string
          feedback_on: string
          feeling: Database["public"]["Enums"]["session_feeling"]
          id?: string
          pain_exercise_id?: string | null
          updated_at?: string
          user_id: string
          workout_id?: string | null
        }
        Update: {
          created_at?: string
          day_id?: string
          feedback_on?: string
          feeling?: Database["public"]["Enums"]["session_feeling"]
          id?: string
          pain_exercise_id?: string | null
          updated_at?: string
          user_id?: string
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "session_feedback_workout_owner_fkey"
            columns: ["workout_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      settings: {
        Row: {
          advanced_mode: boolean
          auto_start_rest: boolean
          bar_weight: number | null
          body_map: string | null
          body_on_profile: boolean
          body_on_today: boolean
          burn_back: boolean
          created_at: string
          findable: boolean
          getting_started: NonNullable<Json>
          haptics: boolean
          hide_in_leagues: boolean
          hide_numbers: boolean
          id: string
          language: string | null
          leagues: boolean
          log_button_side: string
          messages_on: boolean
          photo_reminders: boolean
          photos_on_phone_only: boolean
          posts_on: boolean
          reduce_animations: boolean
          rest_compound_sec: number
          rest_isolation_sec: number
          shake_to_report: boolean
          share_level: boolean
          share_prs: boolean
          share_streak: boolean
          share_workouts: boolean
          squad_on: boolean
          theme: string
          timezone: string
          training_time_slot:
            | Database["public"]["Enums"]["training_time_slot"]
            | null
          units: Json | null
          updated_at: string
          user_id: string
          visibility: Database["public"]["Enums"]["profile_visibility"]
          warmup_sets: boolean
          water_every_hours: number
        }
        ComputedFields: never
        Insert: {
          advanced_mode?: boolean
          auto_start_rest?: boolean
          bar_weight?: number | null
          body_map?: string | null
          body_on_profile?: boolean
          body_on_today?: boolean
          burn_back?: boolean
          created_at?: string
          findable?: boolean
          getting_started?: NonNullable<Json>
          haptics?: boolean
          hide_in_leagues?: boolean
          hide_numbers?: boolean
          id?: string
          language?: string | null
          leagues?: boolean
          log_button_side?: string
          messages_on?: boolean
          photo_reminders?: boolean
          photos_on_phone_only?: boolean
          posts_on?: boolean
          reduce_animations?: boolean
          rest_compound_sec?: number
          rest_isolation_sec?: number
          shake_to_report?: boolean
          share_level?: boolean
          share_prs?: boolean
          share_streak?: boolean
          share_workouts?: boolean
          squad_on?: boolean
          theme?: string
          timezone?: string
          training_time_slot?:
            | Database["public"]["Enums"]["training_time_slot"]
            | null
          units?: Json | null
          updated_at?: string
          user_id: string
          visibility?: Database["public"]["Enums"]["profile_visibility"]
          warmup_sets?: boolean
          water_every_hours?: number
        }
        Update: {
          advanced_mode?: boolean
          auto_start_rest?: boolean
          bar_weight?: number | null
          body_map?: string | null
          body_on_profile?: boolean
          body_on_today?: boolean
          burn_back?: boolean
          created_at?: string
          findable?: boolean
          getting_started?: NonNullable<Json>
          haptics?: boolean
          hide_in_leagues?: boolean
          hide_numbers?: boolean
          id?: string
          language?: string | null
          leagues?: boolean
          log_button_side?: string
          messages_on?: boolean
          photo_reminders?: boolean
          photos_on_phone_only?: boolean
          posts_on?: boolean
          reduce_animations?: boolean
          rest_compound_sec?: number
          rest_isolation_sec?: number
          shake_to_report?: boolean
          share_level?: boolean
          share_prs?: boolean
          share_streak?: boolean
          share_workouts?: boolean
          squad_on?: boolean
          theme?: string
          timezone?: string
          training_time_slot?:
            | Database["public"]["Enums"]["training_time_slot"]
            | null
          units?: Json | null
          updated_at?: string
          user_id?: string
          visibility?: Database["public"]["Enums"]["profile_visibility"]
          warmup_sets?: boolean
          water_every_hours?: number
        }
        Relationships: []
      }
      share_link_attempts: {
        Row: {
          created_at: string
          id: string
          settled_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          settled_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          settled_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      share_links: {
        Row: {
          card: string
          created_at: string
          deleted_at: string | null
          first_name: string | null
          height: number
          id: string
          image_path: string
          kind: string
          moderation: string
          picture_removed_at: string | null
          ref: string
          stats: NonNullable<Json>
          title: string
          user_id: string
          width: number
          workout_id: string | null
        }
        ComputedFields: never
        Insert: {
          card: string
          created_at?: string
          deleted_at?: string | null
          first_name?: string | null
          height: number
          id: string
          image_path: string
          kind: string
          moderation?: string
          picture_removed_at?: string | null
          ref?: string
          stats?: NonNullable<Json>
          title?: string
          user_id: string
          width: number
          workout_id?: string | null
        }
        Update: {
          card?: string
          created_at?: string
          deleted_at?: string | null
          first_name?: string | null
          height?: number
          id?: string
          image_path?: string
          kind?: string
          moderation?: string
          picture_removed_at?: string | null
          ref?: string
          stats?: NonNullable<Json>
          title?: string
          user_id?: string
          width?: number
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "share_links_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      sleep_logs: {
        Row: {
          bedtime: string | null
          created_at: string
          duration_min: number
          hrv_ms: number | null
          id: string
          quality: number | null
          resting_hr: number | null
          slept_on: string
          source: string
          updated_at: string
          user_id: string
          wake_time: string | null
        }
        ComputedFields: never
        Insert: {
          bedtime?: string | null
          created_at?: string
          duration_min: number
          hrv_ms?: number | null
          id?: string
          quality?: number | null
          resting_hr?: number | null
          slept_on: string
          source?: string
          updated_at?: string
          user_id: string
          wake_time?: string | null
        }
        Update: {
          bedtime?: string | null
          created_at?: string
          duration_min?: number
          hrv_ms?: number | null
          id?: string
          quality?: number | null
          resting_hr?: number | null
          slept_on?: string
          source?: string
          updated_at?: string
          user_id?: string
          wake_time?: string | null
        }
        Relationships: []
      }
      squad_suspensions: {
        Row: {
          created_at: string
          reason: string
          until: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reason?: string
          until: string
          user_id: string
        }
        Update: {
          created_at?: string
          reason?: string
          until?: string
          user_id?: string
        }
        Relationships: []
      }
      strength_standards: {
        Row: {
          advanced: number
          age_band: string
          bodyweight_band: number
          elite: number
          id: string
          intermediate: number
          lift: string
          sex: string
        }
        ComputedFields: never
        Insert: {
          advanced: number
          age_band: string
          bodyweight_band: number
          elite: number
          id?: string
          intermediate: number
          lift: string
          sex: string
        }
        Update: {
          advanced?: number
          age_band?: string
          bodyweight_band?: number
          elite?: number
          id?: string
          intermediate?: number
          lift?: string
          sex?: string
        }
        Relationships: []
      }
      together_invites: {
        Row: {
          created_at: string
          invited_by: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invited_by: string
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          invited_by?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "together_invites_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "together_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      together_members: {
        Row: {
          activity: string
          distance_m: number
          elapsed_sec: number
          exercise: string | null
          finished_at: string | null
          joined_at: string
          left_at: string | null
          removed: boolean
          session_id: string
          sets: number
          show_weights: boolean
          updated_at: string
          user_id: string
          weight: string | null
          workout_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity: string
          distance_m?: number
          elapsed_sec?: number
          exercise?: string | null
          finished_at?: string | null
          joined_at?: string
          left_at?: string | null
          removed?: boolean
          session_id: string
          sets?: number
          show_weights?: boolean
          updated_at?: string
          user_id: string
          weight?: string | null
          workout_id?: string | null
        }
        Update: {
          activity?: string
          distance_m?: number
          elapsed_sec?: number
          exercise?: string | null
          finished_at?: string | null
          joined_at?: string
          left_at?: string | null
          removed?: boolean
          session_id?: string
          sets?: number
          show_weights?: boolean
          updated_at?: string
          user_id?: string
          weight?: string | null
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "together_members_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "together_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      together_sessions: {
        Row: {
          closes_at: string
          code: string
          created_at: string
          ended_at: string | null
          follow: Json | null
          host_id: string
          id: string
          rest_until: string | null
          shared_rest: boolean
          status: string
        }
        ComputedFields: never
        Insert: {
          closes_at?: string
          code: string
          created_at?: string
          ended_at?: string | null
          follow?: Json | null
          host_id: string
          id?: string
          rest_until?: string | null
          shared_rest?: boolean
          status?: string
        }
        Update: {
          closes_at?: string
          code?: string
          created_at?: string
          ended_at?: string | null
          follow?: Json | null
          host_id?: string
          id?: string
          rest_until?: string | null
          shared_rest?: boolean
          status?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_id: string
          count: number
          created_at: string
          first_earned_at: string
          id: string
          last_earned_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_id: string
          count?: number
          created_at?: string
          first_earned_at?: string
          id?: string
          last_earned_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          badge_id?: string
          count?: number
          created_at?: string
          first_earned_at?: string
          id?: string
          last_earned_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      water_logs: {
        Row: {
          amount_ml: number
          created_at: string
          id: string
          logged_at: string
          logged_on: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_ml: number
          created_at?: string
          id?: string
          logged_at?: string
          logged_on: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_ml?: number
          created_at?: string
          id?: string
          logged_at?: string
          logged_on?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      weigh_ins: {
        Row: {
          created_at: string
          id: string
          source: string
          user_id: string
          weighed_on: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          source?: string
          user_id: string
          weighed_on: string
          weight_kg: number
        }
        Update: {
          created_at?: string
          id?: string
          source?: string
          user_id?: string
          weighed_on?: string
          weight_kg?: number
        }
        Relationships: []
      }
      workout_sets: {
        Row: {
          completed_at: string | null
          created_at: string
          done: boolean
          exercise_id: string
          exercise_name: string
          exercise_position: number
          id: string
          is_lower: boolean
          is_warmup: boolean | null
          note: string | null
          reps: number
          rest_sec: number | null
          rest_seconds: number | null
          rpe: number | null
          set_position: number
          set_type: Database["public"]["Enums"]["set_type"]
          started_at: string | null
          updated_at: string
          user_id: string
          weight_kg: number
          workout_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          done?: boolean
          exercise_id: string
          exercise_name: string
          exercise_position: number
          id?: string
          is_lower?: boolean
          is_warmup?: never
          note?: string | null
          reps?: number
          rest_sec?: number | null
          rest_seconds?: number | null
          rpe?: number | null
          set_position: number
          set_type?: Database["public"]["Enums"]["set_type"]
          started_at?: string | null
          updated_at?: string
          user_id: string
          weight_kg?: number
          workout_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          done?: boolean
          exercise_id?: string
          exercise_name?: string
          exercise_position?: number
          id?: string
          is_lower?: boolean
          is_warmup?: never
          note?: string | null
          reps?: number
          rest_sec?: number | null
          rest_seconds?: number | null
          rpe?: number | null
          set_position?: number
          set_type?: Database["public"]["Enums"]["set_type"]
          started_at?: string | null
          updated_at?: string
          user_id?: string
          weight_kg?: number
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sets_workout_owner_fkey"
            columns: ["workout_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      workout_templates: {
        Row: {
          created_at: string
          exercises: NonNullable<Json>
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercises?: NonNullable<Json>
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          exercises?: NonNullable<Json>
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workouts: {
        Row: {
          auto_finished: boolean
          created_at: string
          day_id: string
          duration_min: number
          finished_at: string | null
          id: string
          imported_from: string | null
          performed_on: string
          plan_id: string | null
          plan_session_id: string | null
          planned_sets: number | null
          programme_id: string
          prs: string[]
          started_at: string | null
          target_share: number | null
          title: string
          updated_at: string
          user_id: string
          volume_kg: number
          week: number
        }
        ComputedFields: never
        Insert: {
          auto_finished?: boolean
          created_at?: string
          day_id: string
          duration_min?: number
          finished_at?: string | null
          id?: string
          imported_from?: string | null
          performed_on: string
          plan_id?: string | null
          plan_session_id?: string | null
          planned_sets?: number | null
          programme_id: string
          prs?: string[]
          started_at?: string | null
          target_share?: number | null
          title: string
          updated_at?: string
          user_id: string
          volume_kg?: number
          week?: number
        }
        Update: {
          auto_finished?: boolean
          created_at?: string
          day_id?: string
          duration_min?: number
          finished_at?: string | null
          id?: string
          imported_from?: string | null
          performed_on?: string
          plan_id?: string | null
          plan_session_id?: string | null
          planned_sets?: number | null
          programme_id?: string
          prs?: string[]
          started_at?: string | null
          target_share?: number | null
          title?: string
          updated_at?: string
          user_id?: string
          volume_kg?: number
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "workouts_plan_owner_fkey"
            columns: ["plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "workouts_plan_session_owner_fkey"
            columns: ["plan_session_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plan_sessions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      xp_events: {
        Row: {
          created_at: string
          event_key: string | null
          event_on: string
          everyday: boolean
          id: string
          label: string
          month_key: string
          occurred_at: string
          scoring_version: number
          type: Database["public"]["Enums"]["xp_event_type"]
          updated_at: string
          user_id: string
          week_key: string
          workout_id: string | null
          xp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_key?: string | null
          event_on: string
          everyday?: boolean
          id?: string
          label?: string
          month_key: string
          occurred_at?: string
          scoring_version?: number
          type: Database["public"]["Enums"]["xp_event_type"]
          updated_at?: string
          user_id: string
          week_key: string
          workout_id?: string | null
          xp: number
        }
        Update: {
          created_at?: string
          event_key?: string | null
          event_on?: string
          everyday?: boolean
          id?: string
          label?: string
          month_key?: string
          occurred_at?: string
          scoring_version?: number
          type?: Database["public"]["Enums"]["xp_event_type"]
          updated_at?: string
          user_id?: string
          week_key?: string
          workout_id?: string | null
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "xp_events_workout_owner_fkey"
            columns: ["workout_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
    }
    Views: {
      public_profiles: {
        Row: {
          avatar_path: string | null
          first_name: string | null
          id: string | null
          level: number | null
          streak: number | null
          username: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_friend_request: { Args: { requester: string }; Returns: boolean }
      accept_group_invite: { Args: { g: string }; Returns: boolean }
      am_i_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      answer_one_on_one: {
        Args: { accept: boolean; c: string }
        Returns: string
      }
      apply_game_sync: {
        Args: { snapshot: Json; target: string }
        Returns: {
          active_days: number
          best_streak: number
          created_at: string
          freeze_earn_progress: number
          freezes: number
          id: string
          league_tier: Database["public"]["Enums"]["league_tier"]
          level: number
          milestone_days: number
          streak_days: number
          streak_last_secured_on: string | null
          synced_at: string | null
          updated_at: string
          user_id: string
          week_key: string | null
          weekly_xp: number
          xp: number
        }
        SetofOptions: {
          from: "*"
          to: "game_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_goal_week: {
        Args: {
          new_details: Json
          new_phase: Database["public"]["Enums"]["plan_phase"]
          new_sessions: Json
          new_summary: string
          target_plan: string
        }
        Returns: undefined
      }
      apply_plan_week: {
        Args: {
          new_details: Json
          new_sessions: Json
          new_summary: string
          target_plan: string
        }
        Returns: undefined
      }
      blocked_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_name: string
          id: string
          username: string
        }[]
      }
      cancel_one_on_one: { Args: { c: string }; Returns: undefined }
      chat_info: {
        Args: { chat: string }
        Returns: {
          can_send: boolean
          colour: string
          group_id: string
          id: string
          kind: string
          members: Json
          muted: boolean
          other_id: string
          title: string
        }[]
      }
      chat_messages: {
        Args: { before?: string; chat: string; max_messages?: number }
        Returns: {
          avatar_path: string
          body: string
          created_at: string
          first_name: string
          id: string
          kind: string
          reactions: Json
          user_id: string
        }[]
      }
      ai_daily_cap: { Args: { p_user: string }; Returns: number }
      apply_plus_event: {
        Args: {
          p_active: boolean
          p_event_at: string
          p_period_end: string
          p_product: string
          p_store: string
          p_user: string
          p_will_renew?: boolean
        }
        Returns: string
      }
      record_plus_purchase: {
        Args: {
          p_copy_version: string
          p_currency: string
          p_price: number
          p_price_shown: string
          p_product: string
          p_store: string
        }
        Returns: string
      }
      claim_ai_use: {
        Args: {
          p_cap: number
          p_kind: string
          p_per_minute: number
          p_user: string
        }
        Returns: Json
      }
      claim_route_use: {
        Args: { p_cap: number; p_per_minute: number; p_user: string }
        Returns: Json
      }
      claim_share_link: {
        Args: {
          p_live_max: number
          p_per_day: number
          p_per_minute: number
          p_user: string
        }
        Returns: Json
      }
      coach_push_facts: { Args: { at: string; member: string }; Returns: Json }
      coach_push_plan: { Args: { facts: Json }; Returns: Json }
      coach_week_session: {
        Args: {
          at: string
          custom_cardio: string[]
          days: Json
          programme: string
          time_zone: string
          week_start: string
          week_start_since: string
          workouts: Json
        }
        Returns: Json
      }
      group_by_code: {
        Args: { code: string }
        Returns: {
          colour: string
          description: string
          id: string
          is_member: boolean
          members: number
          name: string
        }[]
      }
      group_detail: {
        Args: { g: string }
        Returns: {
          avatar_path: string
          first_name: string
          is_friend: boolean
          is_leader: boolean
          is_me: boolean
          joined_at: string
          level: number
          role: string
          streak: number
          user_id: string
          username: string
          weekly_xp: number
        }[]
      }
      invite_to_group: { Args: { friend: string; g: string }; Returns: boolean }
      invite_together: {
        Args: { friend: string; s: string }
        Returns: undefined
      }
      join_challenge: { Args: { c: string }; Returns: boolean }
      join_group_by_code: { Args: { code: string }; Returns: string }
      join_together: {
        Args: { join_code: string; what: string }
        Returns: string
      }
      leave_challenge: { Args: { c: string }; Returns: undefined }
      leave_chat: { Args: { chat: string }; Returns: undefined }
      leave_group: { Args: { g: string }; Returns: undefined }
      leave_together: {
        Args: { end_for_all?: boolean; s: string }
        Returns: undefined
      }
      link_together_workout: {
        Args: { s: string; w: string }
        Returns: undefined
      }
      mark_chat_read: { Args: { chat: string }; Returns: undefined }
      member_by_code: {
        Args: { code: string }
        Returns: {
          avatar_path: string
          first_name: string
          id: string
          relation: string
          username: string
        }[]
      }
      moderate: {
        Args: { action: string; item: string; note?: string; source: string }
        Returns: undefined
      }
      moderation_log: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          admin_name: string
          created_at: string
          id: string
          item_id: string
          kind: string
          member_id: string
          member_name: string
          note: string
          source: string
        }[]
      }
      moderation_queue: {
        Args: { include_closed?: boolean }
        Returns: {
          content: Json
          created_at: string
          id: string
          kind: string
          member_id: string
          member_name: string
          member_username: string
          reasons: string[]
          repeats: number
          reports: number
          source: string
          status: string
          support: boolean
          suspended_until: string
          urgent: boolean
          warnings: number
        }[]
      }
      mute_chat: { Args: { chat: string; mute: boolean }; Returns: undefined }
      my_challenges: {
        Args: Record<PropertyKey, never>
        Returns: {
          challenge: string
          ends_on: string
          finished_at: string
          group_id: string
          group_name: string
          id: string
          people: Json
          progress: number
          starts_on: string
          status: string
        }[]
      }
      my_chats: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_path: string
          colour: string
          group_id: string
          id: string
          kind: string
          last_at: string
          last_body: string
          last_first_name: string
          last_kind: string
          last_user_id: string
          muted: boolean
          other_id: string
          title: string
          unread: number
        }[]
      }
      my_groups: {
        Args: Record<PropertyKey, never>
        Returns: {
          colour: string
          description: string
          id: string
          invite_code: string
          invited_by: string
          joined_at: string
          leader_id: string
          leader_name: string
          members: number
          name: string
          role: string
        }[]
      }
      my_last_league: {
        Args: Record<PropertyKey, never>
        Returns: {
          outcome: Database["public"]["Enums"]["league_outcome"]
          rank: number
          size: number
          tier: Database["public"]["Enums"]["league_tier"]
          week_key: string
        }[]
      }
      my_league: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_path: string
          ends_at: string
          first_name: string
          is_friend: boolean
          is_me: boolean
          joined_at: string
          member_key: string
          rank: number
          reached_at: string
          size: number
          starts_at: string
          tier: Database["public"]["Enums"]["league_tier"]
          user_id: string
          username: string
          weekly_xp: number
        }[]
      }
      my_one_on_ones: {
        Args: Record<PropertyKey, never>
        Returns: {
          accepted_at: string
          created_at: string
          ends_on: string
          expires_at: string
          id: string
          metric: string
          my_score: number
          outcome: string
          sent: boolean
          settled_at: string
          starts_on: string
          status: string
          their_avatar: string
          their_name: string
          their_score: number
          them: string
        }[]
      }
      my_squad_notices: {
        Args: Record<PropertyKey, never>
        Returns: {
          suspended_until: string
          warning: string
          warning_id: string
        }[]
      }
      my_together: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          created_at: string
          follow: Json
          host_name: string
          invited: boolean
          rest_until: string
          session_id: string
          shared_rest: boolean
        }[]
      }
      nudge: { Args: { target: string }; Returns: boolean }
      open_direct_chat: { Args: { friend: string }; Returns: string }
      prune_route_uses: { Args: Record<PropertyKey, never>; Returns: number }
      public_share_link: {
        Args: { link_id: string }
        Returns: {
          card: string
          created_at: string
          first_name: string
          friend_code: string
          height: number
          image_path: string
          kind: string
          stats: Json
          title: string
          width: number
        }[]
      }
      push_apply: { Args: { decisions: Json }; Returns: number }
      push_lease: {
        Args: { n: number; test_rows?: boolean }
        Returns: {
          created_at: string
          decided_at: string | null
          id: string
          kind: string
          leased_until: string | null
          local_test: boolean
          payload: NonNullable<Json>
          reason: string | null
          send_after: string | null
          state: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notification_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      push_receipts_due: {
        Args: { n: number; older_than?: string; test_rows?: boolean }
        Returns: {
          attempts: number
          id: string
          sent_at: string
          ticket_id: string
        }[]
      }
      push_recipients: {
        Args: { ids: string[] }
        Returns: {
          blocked: string[]
          devices: Json
          language: string
          minor: boolean
          notifications: Json
          sent_today: number
          time_zone: string
          user_id: string
        }[]
      }
      push_record: {
        Args: { remove_devices?: string[]; results: Json }
        Returns: undefined
      }
      push_take: {
        Args: { n: number; test_rows?: boolean }
        Returns: {
          attempts: number
          body: string
          id: string
          kind: string
          link: string
          title: string
          token: string
        }[]
      }
      react_to_message: {
        Args: { give?: boolean; message: string; reaction: string }
        Returns: undefined
      }
      recap_push_plan: {
        Args: { at: string; units?: Json }
        Returns: {
          from_day: string
          period: string
          to_day: string
          type: string
        }[]
      }
      register_device: {
        Args: {
          device_platform: Database["public"]["Enums"]["device_platform"]
          replaces?: string
          token: string
          version?: string
        }
        Returns: undefined
      }
      remove_group_member: {
        Args: { g: string; member: string }
        Returns: boolean
      }
      report_item: {
        Args: { details?: string; subject: string; what: string; why: string }
        Returns: undefined
      }
      run_coach_pushes: { Args: { at?: string }; Returns: number }
      run_league_week: { Args: Record<PropertyKey, never>; Returns: number }
      run_one_on_ones: { Args: Record<PropertyKey, never>; Returns: number }
      run_recap_pushes: { Args: { at?: string }; Returns: number }
      search_members: {
        Args: { term: string }
        Returns: {
          avatar_path: string
          first_name: string
          id: string
          relation: string
          username: string
        }[]
      }
      send_friend_request: { Args: { target: string }; Returns: string }
      send_test_push: { Args: Record<PropertyKey, never>; Returns: undefined }
      settle_group_leaders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      squad_comments: {
        Args: { post: string }
        Returns: {
          avatar_path: string
          body: string
          can_delete: boolean
          created_at: string
          first_name: string
          id: string
          user_id: string
        }[]
      }
      squad_feed: {
        Args: { before?: string; max_posts?: number; only_post?: string }
        Returns: {
          avatar_path: string
          caption: string
          comments: number
          created_at: string
          first_name: string
          id: string
          liked: boolean
          liked_by: string[]
          likes: number
          photos: Json
          title: string
          user_id: string
          username: string
          visibility: string
          workout: Json
        }[]
      }
      squad_people: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_path: string
          first_name: string
          id: string
          league_tier: Database["public"]["Enums"]["league_tier"]
          level: number
          nudged: boolean
          nudged_me_at: string
          relation: string
          since: string
          streak: number
          username: string
          weekly_xp: number
        }[]
      }
      start_challenge: {
        Args: { friends?: string[]; g?: string; what: string }
        Returns: string
      }
      start_one_on_one: {
        Args: { friend: string; what: string }
        Returns: string
      }
      start_profile: {
        Args: {
          p_date_of_birth: string
          p_first_name: string
          p_marketing_consent?: boolean
        }
        Returns: boolean
      }
      start_together: {
        Args: { follow_day?: Json; rest?: boolean; what: string }
        Returns: {
          code: string
          id: string
        }[]
      }
      together_labels: {
        Args: { workout_ids: string[] }
        Returns: {
          names: string[]
          others: number
          workout_id: string
        }[]
      }
      together_live: {
        Args: {
          distance?: number
          done?: boolean
          elapsed?: number
          exercise_now?: string
          s: string
          sets_done?: number
          show_weight?: boolean
          weight_now?: string
        }
        Returns: undefined
      }
      together_rest: {
        Args: { s: string; seconds: number }
        Returns: undefined
      }
      together_session: {
        Args: { s: string }
        Returns: {
          activity: string
          avatar: string
          distance_m: number
          elapsed_sec: number
          exercise: string
          finished: boolean
          first_name: string
          host: boolean
          left_at: string
          me: boolean
          sets: number
          source: string
          user_id: string
          weight: string
          workout_id: string
          workout_m: number
          workout_sec: number
        }[]
      }
      together_session_open: { Args: { s: string }; Returns: boolean }
      unregister_device: { Args: { token: string }; Returns: undefined }
      username_available: {
        Args: { candidate: string; for_user?: string }
        Returns: boolean
      }
    }
    Enums: {
      activity_level: "sedentary" | "light" | "moderate" | "active" | "athlete"
      age_band: "16-17" | "18+"
      avatar_status: "none" | "pending" | "approved" | "rejected"
      badge_family: "Consistency" | "Strength" | "Fuel" | "Explorer" | "Social"
      cardio_source:
        | "Apple Health"
        | "Manual"
        | "GPS"
        | "Strava"
        | "Google Health"
        | "Health Connect"
      cardio_tracking_type: "cardio" | "intervals" | "time"
      consent_kind:
        | "terms"
        | "privacy"
        | "health_data"
        | "marketing"
        | "analytics"
        | "ai_coach"
      custom_exercise_kind:
        | "weight_reps"
        | "bodyweight"
        | "assisted"
        | "time"
        | "distance"
      device_platform: "ios" | "android" | "web"
      diet_type: "omnivore" | "pescatarian" | "vegetarian" | "vegan" | "halal"
      equipment_access: "gym" | "dumbbells" | "bodyweight"
      event_goal: "hybrid-race" | "functional-fitness" | "boxing-camp"
      experience_level: "beginner" | "intermediate" | "advanced"
      feedback_kind: "recommendation" | "food" | "general"
      food_kind: "4core" | "food"
      goal_type: "build" | "lean" | "perform" | "maintain" | "lose"
      league_outcome: "promoted" | "stayed" | "demoted"
      league_tier:
        | "Bronze"
        | "Silver"
        | "Gold"
        | "Platinum"
        | "Diamond"
        | "Core"
      log_source:
        | "scan"
        | "scan · no pts"
        | "manual"
        | "barcode"
        | "search"
        | "quick-add"
        | "recipe"
        | "queued"
        | "photo"
        | "describe"
        | "copy"
        | "saved-meal"
      meal_type:
        | "breakfast"
        | "lunch"
        | "dinner"
        | "snacks"
        | "before-training"
        | "after-training"
      muscle_region:
        | "chest"
        | "front-deltoids"
        | "back-deltoids"
        | "trapezius"
        | "upper-back"
        | "lower-back"
        | "biceps"
        | "triceps"
        | "forearm"
        | "abs"
        | "obliques"
        | "gluteal"
        | "quadriceps"
        | "hamstring"
        | "adductor"
        | "abductors"
        | "calves"
      plan_phase: "base" | "build" | "peak" | "taper"
      plan_source: "generated" | "edited" | "custom"
      plan_split:
        | "auto"
        | "full-body"
        | "upper-lower"
        | "ppl"
        | "ppl2"
        | "arnold"
        | "bro"
        | "hybrid"
      profile_visibility: "public" | "friends" | "private"
      progress_metric: "weight" | "oneRm" | "setVolume" | "totalVolume" | "reps"
      session_feeling: "easy" | "right" | "hard"
      session_load: "low" | "moderate" | "high"
      set_type: "working" | "warmup"
      sex: "male" | "female"
      training_time_slot: "morning" | "after-work" | "evening"
      unit_system: "metric" | "imperial"
      xp_event_type:
        | "meal_logged"
        | "food_log_complete"
        | "protein_target_hit"
        | "water_target_hit"
        | "workout_finished"
        | "new_pr"
        | "rest_day_logged"
        | "coach_action"
        | "daily_quest"
        | "weekly_quest"
        | "core_closed"
        | "perfect_day"
        | "friend_joined"
        | "streak_milestone"
        | "challenge_win"
        | "challenge_finish"
        | "train_together"
        | "can_scan"
        | "demo_grant"
        | "group_leader"
        | "muscle_level_up"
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
      activity_level: ["sedentary", "light", "moderate", "active", "athlete"],
      age_band: ["16-17", "18+"],
      avatar_status: ["none", "pending", "approved", "rejected"],
      badge_family: ["Consistency", "Strength", "Fuel", "Explorer", "Social"],
      cardio_source: [
        "Apple Health",
        "Manual",
        "GPS",
        "Strava",
        "Google Health",
        "Health Connect",
      ],
      cardio_tracking_type: ["cardio", "intervals", "time"],
      consent_kind: [
        "terms",
        "privacy",
        "health_data",
        "marketing",
        "analytics",
        "ai_coach",
      ],
      custom_exercise_kind: [
        "weight_reps",
        "bodyweight",
        "assisted",
        "time",
        "distance",
      ],
      device_platform: ["ios", "android", "web"],
      diet_type: ["omnivore", "pescatarian", "vegetarian", "vegan", "halal"],
      equipment_access: ["gym", "dumbbells", "bodyweight"],
      event_goal: ["hybrid-race", "functional-fitness", "boxing-camp"],
      experience_level: ["beginner", "intermediate", "advanced"],
      feedback_kind: ["recommendation", "food", "general"],
      food_kind: ["4core", "food"],
      goal_type: ["build", "lean", "perform", "maintain", "lose"],
      league_outcome: ["promoted", "stayed", "demoted"],
      league_tier: ["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Core"],
      log_source: [
        "scan",
        "scan · no pts",
        "manual",
        "barcode",
        "search",
        "quick-add",
        "recipe",
        "queued",
        "photo",
        "describe",
        "copy",
        "saved-meal",
      ],
      meal_type: [
        "breakfast",
        "lunch",
        "dinner",
        "snacks",
        "before-training",
        "after-training",
      ],
      muscle_region: [
        "chest",
        "front-deltoids",
        "back-deltoids",
        "trapezius",
        "upper-back",
        "lower-back",
        "biceps",
        "triceps",
        "forearm",
        "abs",
        "obliques",
        "gluteal",
        "quadriceps",
        "hamstring",
        "adductor",
        "abductors",
        "calves",
      ],
      plan_phase: ["base", "build", "peak", "taper"],
      plan_source: ["generated", "edited", "custom"],
      plan_split: [
        "auto",
        "full-body",
        "upper-lower",
        "ppl",
        "ppl2",
        "arnold",
        "bro",
        "hybrid",
      ],
      profile_visibility: ["public", "friends", "private"],
      progress_metric: ["weight", "oneRm", "setVolume", "totalVolume", "reps"],
      session_feeling: ["easy", "right", "hard"],
      session_load: ["low", "moderate", "high"],
      set_type: ["working", "warmup"],
      sex: ["male", "female"],
      training_time_slot: ["morning", "after-work", "evening"],
      unit_system: ["metric", "imperial"],
      xp_event_type: [
        "meal_logged",
        "food_log_complete",
        "protein_target_hit",
        "water_target_hit",
        "workout_finished",
        "new_pr",
        "rest_day_logged",
        "coach_action",
        "daily_quest",
        "weekly_quest",
        "core_closed",
        "perfect_day",
        "friend_joined",
        "streak_milestone",
        "challenge_win",
        "challenge_finish",
        "train_together",
        "can_scan",
        "demo_grant",
        "group_leader",
        "muscle_level_up",
      ],
    },
  },
} as const
