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
    PostgrestVersion: "14.5"
  }
  billing: {
    Tables: {
      user_entitlements: {
        Row: {
          created_at: string
          free_completed_plan_count: number
          free_completed_plan_limit: number
          owner_id: string
          plan: Database["public"]["Enums"]["billing_plan"]
          premium_current_period_end: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          free_completed_plan_count?: number
          free_completed_plan_limit?: number
          owner_id: string
          plan?: Database["public"]["Enums"]["billing_plan"]
          premium_current_period_end?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          free_completed_plan_count?: number
          free_completed_plan_limit?: number
          owner_id?: string
          plan?: Database["public"]["Enums"]["billing_plan"]
          premium_current_period_end?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  catalog: {
    Tables: {
      normalized_ingredients: {
        Row: {
          canonical_name: string
          created_at: string
          default_density: number | null
          default_piece_grams: number | null
          display_name: string
          id: string
          ingredient_family: string | null
          package_unit_kind: string | null
          shelf_life_days_open: number | null
          shelf_life_days_unopened: number | null
          updated_at: string
        }
        Insert: {
          canonical_name: string
          created_at?: string
          default_density?: number | null
          default_piece_grams?: number | null
          display_name: string
          id?: string
          ingredient_family?: string | null
          package_unit_kind?: string | null
          shelf_life_days_open?: number | null
          shelf_life_days_unopened?: number | null
          updated_at?: string
        }
        Update: {
          canonical_name?: string
          created_at?: string
          default_density?: number | null
          default_piece_grams?: number | null
          display_name?: string
          id?: string
          ingredient_family?: string | null
          package_unit_kind?: string | null
          shelf_life_days_open?: number | null
          shelf_life_days_unopened?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      recipe_contents: {
        Row: {
          attribution_text: string | null
          author_name: string | null
          content_source: string
          content_status: Database["public"]["Enums"]["recipe_content_status"]
          created_at: string
          equipment_items: string[]
          fetched_at: string | null
          hero_description: string | null
          ingredient_groups: Json
          instruction_steps: Json
          raw_schema: Json
          recipe_id: string
          storage_notes: string | null
          time_text: string | null
          updated_at: string
          yield_text: string | null
        }
        Insert: {
          attribution_text?: string | null
          author_name?: string | null
          content_source?: string
          content_status?: Database["public"]["Enums"]["recipe_content_status"]
          created_at?: string
          equipment_items?: string[]
          fetched_at?: string | null
          hero_description?: string | null
          ingredient_groups?: Json
          instruction_steps?: Json
          raw_schema?: Json
          recipe_id: string
          storage_notes?: string | null
          time_text?: string | null
          updated_at?: string
          yield_text?: string | null
        }
        Update: {
          attribution_text?: string | null
          author_name?: string | null
          content_source?: string
          content_status?: Database["public"]["Enums"]["recipe_content_status"]
          created_at?: string
          equipment_items?: string[]
          fetched_at?: string | null
          hero_description?: string | null
          ingredient_groups?: Json
          instruction_steps?: Json
          raw_schema?: Json
          recipe_id?: string
          storage_notes?: string | null
          time_text?: string | null
          updated_at?: string
          yield_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recipe_contents_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: true
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_ingredients: {
        Row: {
          created_at: string
          id: string
          normalized_base_unit: string | null
          normalized_ingredient_id: string | null
          normalized_quantity_base: number | null
          optional: boolean
          pantry_staple_candidate: boolean
          position: number
          quantity_unit: string | null
          quantity_value: number | null
          raw_text: string
          recipe_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          normalized_base_unit?: string | null
          normalized_ingredient_id?: string | null
          normalized_quantity_base?: number | null
          optional?: boolean
          pantry_staple_candidate?: boolean
          position: number
          quantity_unit?: string | null
          quantity_value?: number | null
          raw_text: string
          recipe_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          normalized_base_unit?: string | null
          normalized_ingredient_id?: string | null
          normalized_quantity_base?: number | null
          optional?: boolean
          pantry_staple_candidate?: boolean
          position?: number
          quantity_unit?: string | null
          quantity_value?: number | null
          raw_text?: string
          recipe_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_normalized_ingredient_id_fkey"
            columns: ["normalized_ingredient_id"]
            isOneToOne: false
            referencedRelation: "normalized_ingredients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_sources: {
        Row: {
          broken_report_count: number
          canonical_url: string | null
          created_at: string
          id: string
          last_checked_at: string | null
          last_content_hash: string | null
          last_http_status: number | null
          source_domain: string
          source_name: string
          source_url: string
          status: Database["public"]["Enums"]["source_status"]
          updated_at: string
        }
        Insert: {
          broken_report_count?: number
          canonical_url?: string | null
          created_at?: string
          id?: string
          last_checked_at?: string | null
          last_content_hash?: string | null
          last_http_status?: number | null
          source_domain: string
          source_name: string
          source_url: string
          status?: Database["public"]["Enums"]["source_status"]
          updated_at?: string
        }
        Update: {
          broken_report_count?: number
          canonical_url?: string | null
          created_at?: string
          id?: string
          last_checked_at?: string | null
          last_content_hash?: string | null
          last_http_status?: number | null
          source_domain?: string
          source_name?: string
          source_url?: string
          status?: Database["public"]["Enums"]["source_status"]
          updated_at?: string
        }
        Relationships: []
      }
      recipes: {
        Row: {
          batch_friendly: boolean
          cook_time_minutes: number | null
          created_at: string
          cuisine_tags: string[]
          dietary_tags: string[]
          dinner_fit_score: number
          dish_type_tags: string[]
          embedding: string | null
          embedding_updated_at: string | null
          equipment_tags: string[]
          goal_tags: string[]
          hosted_content_status: Database["public"]["Enums"]["recipe_content_status"]
          id: string
          cached_image_url: string | null
          image_url: string | null
          ingredient_embedding: string | null
          ingredient_embedding_updated_at: string | null
          is_selectable: boolean
          lunch_fit_score: number
          max_repeat_uses: number
          meal_prep_score: number
          meal_role: Database["public"]["Enums"]["meal_role"]
          prep_time_minutes: number | null
          publisher_name: string | null
          publisher_url: string | null
          quality_score: number | null
          quality_score_source: string | null
          servings_default: number | null
          source_area: string | null
          source_category: string | null
          source_id: string
          source_name: string
          source_rating_count: number | null
          source_rating_scale: number | null
          source_rating_value: number | null
          source_url: string
          summary: string | null
          title: string
          total_time_minutes: number | null
          updated_at: string
        }
        Insert: {
          batch_friendly?: boolean
          cook_time_minutes?: number | null
          created_at?: string
          cuisine_tags?: string[]
          dietary_tags?: string[]
          dinner_fit_score?: number
          dish_type_tags?: string[]
          embedding?: string | null
          embedding_updated_at?: string | null
          equipment_tags?: string[]
          goal_tags?: string[]
          hosted_content_status?: Database["public"]["Enums"]["recipe_content_status"]
          id?: string
          cached_image_url?: string | null
          image_url?: string | null
          ingredient_embedding?: string | null
          ingredient_embedding_updated_at?: string | null
          is_selectable?: boolean
          lunch_fit_score?: number
          max_repeat_uses?: number
          meal_prep_score?: number
          meal_role?: Database["public"]["Enums"]["meal_role"]
          prep_time_minutes?: number | null
          publisher_name?: string | null
          publisher_url?: string | null
          quality_score?: number | null
          quality_score_source?: string | null
          servings_default?: number | null
          source_area?: string | null
          source_category?: string | null
          source_id: string
          source_name: string
          source_rating_count?: number | null
          source_rating_scale?: number | null
          source_rating_value?: number | null
          source_url: string
          summary?: string | null
          title: string
          total_time_minutes?: number | null
          updated_at?: string
        }
        Update: {
          batch_friendly?: boolean
          cook_time_minutes?: number | null
          created_at?: string
          cuisine_tags?: string[]
          dietary_tags?: string[]
          dinner_fit_score?: number
          dish_type_tags?: string[]
          embedding?: string | null
          embedding_updated_at?: string | null
          equipment_tags?: string[]
          goal_tags?: string[]
          hosted_content_status?: Database["public"]["Enums"]["recipe_content_status"]
          id?: string
          cached_image_url?: string | null
          image_url?: string | null
          ingredient_embedding?: string | null
          ingredient_embedding_updated_at?: string | null
          is_selectable?: boolean
          lunch_fit_score?: number
          max_repeat_uses?: number
          meal_prep_score?: number
          meal_role?: Database["public"]["Enums"]["meal_role"]
          prep_time_minutes?: number | null
          publisher_name?: string | null
          publisher_url?: string | null
          quality_score?: number | null
          quality_score_source?: string | null
          servings_default?: number | null
          source_area?: string | null
          source_category?: string | null
          source_id?: string
          source_name?: string
          source_rating_count?: number | null
          source_rating_scale?: number | null
          source_rating_value?: number | null
          source_url?: string
          summary?: string | null
          title?: string
          total_time_minutes?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "recipe_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_skus: {
        Row: {
          aisle_label: string | null
          created_at: string
          external_sku_id: string | null
          id: string
          last_known_price_cents: number | null
          normalized_ingredient_id: string
          package_base_unit: string
          package_quantity_base: number
          price_updated_at: string | null
          retailer_name: string | null
          sku_name: string
          temp_zone: string | null
          updated_at: string
        }
        Insert: {
          aisle_label?: string | null
          created_at?: string
          external_sku_id?: string | null
          id?: string
          last_known_price_cents?: number | null
          normalized_ingredient_id: string
          package_base_unit: string
          package_quantity_base: number
          price_updated_at?: string | null
          retailer_name?: string | null
          sku_name: string
          temp_zone?: string | null
          updated_at?: string
        }
        Update: {
          aisle_label?: string | null
          created_at?: string
          external_sku_id?: string | null
          id?: string
          last_known_price_cents?: number | null
          normalized_ingredient_id?: string
          package_base_unit?: string
          package_quantity_base?: number
          price_updated_at?: string | null
          retailer_name?: string | null
          sku_name?: string
          temp_zone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retail_skus_normalized_ingredient_id_fkey"
            columns: ["normalized_ingredient_id"]
            isOneToOne: false
            referencedRelation: "normalized_ingredients"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      format_recipe_embedding_text: {
        Args: { p_recipe_id: string }
        Returns: string
      }
      format_recipe_ingredient_embedding_text: {
        Args: { p_recipe_id: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  ops: {
    Tables: {
      agent_logs: {
        Row: {
          action_key: string | null
          created_at: string
          error: Json | null
          event_name: string
          fallback: Json | null
          id: string
          owner_id: string
          parent_span_id: string | null
          payload: Json
          screen_path: string | null
          session_id: string
          source: string
          span_id: string
          stage: string
          status: string
          trace_id: string
        }
        Insert: {
          action_key?: string | null
          created_at?: string
          error?: Json | null
          event_name: string
          fallback?: Json | null
          id?: string
          owner_id: string
          parent_span_id?: string | null
          payload?: Json
          screen_path?: string | null
          session_id: string
          source: string
          span_id: string
          stage?: string
          status: string
          trace_id: string
        }
        Update: {
          action_key?: string | null
          created_at?: string
          error?: Json | null
          event_name?: string
          fallback?: Json | null
          id?: string
          owner_id?: string
          parent_span_id?: string | null
          payload?: Json
          screen_path?: string | null
          session_id?: string
          source?: string
          span_id?: string
          stage?: string
          status?: string
          trace_id?: string
        }
        Relationships: []
      }
      recipe_embedding_jobs: {
        Row: {
          attempt_count: number
          claimed_at: string | null
          claimed_by: string | null
          completed_at: string | null
          created_at: string
          id: string
          last_error: string | null
          last_provider_status: number | null
          last_request_count: number | null
          last_token_count: number | null
          next_attempt_at: string
          queued_at: string
          recipe_id: string
          requires_refresh: boolean
          status: string
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          claimed_at?: string | null
          claimed_by?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          last_provider_status?: number | null
          last_request_count?: number | null
          last_token_count?: number | null
          next_attempt_at?: string
          queued_at?: string
          recipe_id: string
          requires_refresh?: boolean
          status?: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          claimed_at?: string | null
          claimed_by?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          last_provider_status?: number | null
          last_request_count?: number | null
          last_token_count?: number | null
          next_attempt_at?: string
          queued_at?: string
          recipe_id?: string
          requires_refresh?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      recipe_embedding_quota_windows: {
        Row: {
          created_at: string
          request_count: number
          token_count: number
          updated_at: string
          window_kind: string
          window_start: string
        }
        Insert: {
          created_at?: string
          request_count?: number
          token_count?: number
          updated_at?: string
          window_kind: string
          window_start: string
        }
        Update: {
          created_at?: string
          request_count?: number
          token_count?: number
          updated_at?: string
          window_kind?: string
          window_start?: string
        }
        Relationships: []
      }
      recipe_import_run_items: {
        Row: {
          created_at: string
          external_recipe_id: string
          id: string
          notes: string | null
          payload_json: Json
          recipe_id: string | null
          recipe_title: string | null
          run_id: string
          source_url: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          external_recipe_id: string
          id?: string
          notes?: string | null
          payload_json?: Json
          recipe_id?: string | null
          recipe_title?: string | null
          run_id: string
          source_url?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          external_recipe_id?: string
          id?: string
          notes?: string | null
          payload_json?: Json
          recipe_id?: string | null
          recipe_title?: string | null
          run_id?: string
          source_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_import_run_items_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "recipe_import_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_import_runs: {
        Row: {
          config_json: Json
          created_at: string
          finished_at: string | null
          id: string
          initiated_by: string
          notes: string | null
          source_key: string
          source_name: string
          started_at: string
          stats_json: Json
          status: string
          updated_at: string
        }
        Insert: {
          config_json?: Json
          created_at?: string
          finished_at?: string | null
          id?: string
          initiated_by?: string
          notes?: string | null
          source_key: string
          source_name: string
          started_at?: string
          stats_json?: Json
          status?: string
          updated_at?: string
        }
        Update: {
          config_json?: Json
          created_at?: string
          finished_at?: string | null
          id?: string
          initiated_by?: string
          notes?: string | null
          source_key?: string
          source_name?: string
          started_at?: string
          stats_json?: Json
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      recipe_source_checks: {
        Row: {
          check_status: string
          content_hash: string | null
          created_at: string
          http_status: number | null
          id: string
          source_id: string
        }
        Insert: {
          check_status: string
          content_hash?: string | null
          created_at?: string
          http_status?: number | null
          id?: string
          source_id: string
        }
        Update: {
          check_status?: string
          content_hash?: string | null
          created_at?: string
          http_status?: number | null
          id?: string
          source_id?: string
        }
        Relationships: []
      }
      recipe_source_reports: {
        Row: {
          created_at: string
          id: string
          owner_id: string | null
          reason: string | null
          recipe_id: string
          status: Database["public"]["Enums"]["source_report_status"]
        }
        Insert: {
          created_at?: string
          id?: string
          owner_id?: string | null
          reason?: string | null
          recipe_id: string
          status?: Database["public"]["Enums"]["source_report_status"]
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string | null
          reason?: string | null
          recipe_id?: string
          status?: Database["public"]["Enums"]["source_report_status"]
        }
        Relationships: []
      }
      runtime_issue_reports: {
        Row: {
          created_at: string
          error: Json | null
          id: string
          issue_type: string
          message: string
          owner_id: string
          payload: Json
          screen_path: string | null
          session_id: string
          severity: string
          source: string
          title: string
          trace_id: string | null
        }
        Insert: {
          created_at?: string
          error?: Json | null
          id?: string
          issue_type: string
          message: string
          owner_id: string
          payload?: Json
          screen_path?: string | null
          session_id: string
          severity: string
          source: string
          title: string
          trace_id?: string | null
        }
        Update: {
          created_at?: string
          error?: Json | null
          id?: string
          issue_type?: string
          message?: string
          owner_id?: string
          payload?: Json
          screen_path?: string | null
          session_id?: string
          severity?: string
          source?: string
          title?: string
          trace_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_next_recipe_embedding_job: {
        Args: { p_worker_id?: string }
        Returns: {
          attempt_count: number
          claimed_at: string
          queued_at: string
          recipe_id: string
        }[]
      }
      enqueue_recipe_embedding_job: {
        Args: { p_recipe_id: string }
        Returns: undefined
      }
      fail_recipe_embedding_job: {
        Args: {
          p_error: string
          p_provider_status?: number
          p_recipe_id: string
        }
        Returns: undefined
      }
      finish_recipe_embedding_job: {
        Args: {
          p_provider_status?: number
          p_recipe_id: string
          p_request_count: number
          p_token_count: number
        }
        Returns: undefined
      }
      get_int_setting: {
        Args: { p_default: number; p_setting_name: string }
        Returns: number
      }
      get_recipe_embedding_payload: {
        Args: { p_recipe_id: string }
        Returns: {
          ingredient_text: string
          recipe_text: string
          title: string
        }[]
      }
      get_recipe_embedding_queue_stats: {
        Args: never
        Returns: {
          completed_count: number
          day_requests_used: number
          failed_count: number
          minute_requests_used: number
          minute_tokens_used: number
          oldest_queued_at: string
          queued_count: number
          running_count: number
        }[]
      }
      kick_recipe_embedding_queue_worker: { Args: never; Returns: number }
      read_runtime_secret: {
        Args: { p_setting_name: string; p_vault_name: string }
        Returns: string
      }
      release_recipe_embedding_job: {
        Args: {
          p_delay_seconds?: number
          p_error?: string
          p_recipe_id: string
        }
        Returns: undefined
      }
      report_recipe_source_issue: {
        Args: { p_owner_id: string; p_reason: string; p_recipe_id: string }
        Returns: string
      }
      reserve_recipe_embedding_quota: {
        Args: { p_now?: string; p_request_count: number; p_token_count: number }
        Returns: {
          day_requests_remaining: number
          granted: boolean
          minute_requests_remaining: number
          minute_tokens_remaining: number
          retry_after_seconds: number
        }[]
      }
      schedule_recipe_embedding_queue_worker: {
        Args: { p_schedule?: string }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  planner: {
    Tables: {
      completion_requests: {
        Row: {
          created_at: string
          draft_id: string
          failure_reason: string | null
          finished_at: string | null
          id: string
          inventory_snapshot_id: string | null
          planner_version: string
          request_hash: string
          started_at: string | null
          status: Database["public"]["Enums"]["completion_status"]
        }
        Insert: {
          created_at?: string
          draft_id: string
          failure_reason?: string | null
          finished_at?: string | null
          id?: string
          inventory_snapshot_id?: string | null
          planner_version: string
          request_hash: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["completion_status"]
        }
        Update: {
          created_at?: string
          draft_id?: string
          failure_reason?: string | null
          finished_at?: string | null
          id?: string
          inventory_snapshot_id?: string | null
          planner_version?: string
          request_hash?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["completion_status"]
        }
        Relationships: [
          {
            foreignKeyName: "completion_requests_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "plan_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "completion_requests_inventory_snapshot_id_fkey"
            columns: ["inventory_snapshot_id"]
            isOneToOne: false
            referencedRelation: "inventory_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      draft_recommendations: {
        Row: {
          compatibility_score: number | null
          created_at: string
          draft_id: string
          explanation_json: Json
          id: string
          new_items_count: number | null
          rank: number
          recipe_id: string
          shared_ingredient_score: number | null
          vector_distance: number | null
        }
        Insert: {
          compatibility_score?: number | null
          created_at?: string
          draft_id: string
          explanation_json?: Json
          id?: string
          new_items_count?: number | null
          rank: number
          recipe_id: string
          shared_ingredient_score?: number | null
          vector_distance?: number | null
        }
        Update: {
          compatibility_score?: number | null
          created_at?: string
          draft_id?: string
          explanation_json?: Json
          id?: string
          new_items_count?: number | null
          rank?: number
          recipe_id?: string
          shared_ingredient_score?: number | null
          vector_distance?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "draft_recommendations_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "plan_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      finished_plans: {
        Row: {
          added_recipe_count: number
          archived_at: string | null
          completion_request_id: string
          created_at: string
          estimated_meals_covered: number | null
          estimated_total_cost_cents: number | null
          horizon_days: number
          id: string
          leftover_disclosure: Json
          owner_id: string
          preset_id: string
          reuse_score: number | null
          selected_recipe_count: number
          source_draft_id: string
          started_at: string | null
          status: Database["public"]["Enums"]["plan_status"]
          target_recipe_count: number
          title: string
          updated_at: string
        }
        Insert: {
          added_recipe_count?: number
          archived_at?: string | null
          completion_request_id: string
          created_at?: string
          estimated_meals_covered?: number | null
          estimated_total_cost_cents?: number | null
          horizon_days: number
          id?: string
          leftover_disclosure?: Json
          owner_id: string
          preset_id: string
          reuse_score?: number | null
          selected_recipe_count: number
          source_draft_id: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["plan_status"]
          target_recipe_count: number
          title: string
          updated_at?: string
        }
        Update: {
          added_recipe_count?: number
          archived_at?: string | null
          completion_request_id?: string
          created_at?: string
          estimated_meals_covered?: number | null
          estimated_total_cost_cents?: number | null
          horizon_days?: number
          id?: string
          leftover_disclosure?: Json
          owner_id?: string
          preset_id?: string
          reuse_score?: number | null
          selected_recipe_count?: number
          source_draft_id?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["plan_status"]
          target_recipe_count?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finished_plans_completion_request_id_fkey"
            columns: ["completion_request_id"]
            isOneToOne: false
            referencedRelation: "completion_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finished_plans_preset_id_fkey"
            columns: ["preset_id"]
            isOneToOne: false
            referencedRelation: "presets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finished_plans_source_draft_id_fkey"
            columns: ["source_draft_id"]
            isOneToOne: false
            referencedRelation: "plan_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      grocery_list_items: {
        Row: {
          aisle_label: string | null
          created_at: string
          display_name: string
          grocery_list_id: string
          id: string
          item_state: Database["public"]["Enums"]["grocery_item_state"]
          normalized_ingredient_id: string | null
          notes: string | null
          purchase_required: boolean
          quantity_display: string
          sku_id: string | null
          temp_zone: string | null
        }
        Insert: {
          aisle_label?: string | null
          created_at?: string
          display_name: string
          grocery_list_id: string
          id?: string
          item_state?: Database["public"]["Enums"]["grocery_item_state"]
          normalized_ingredient_id?: string | null
          notes?: string | null
          purchase_required?: boolean
          quantity_display: string
          sku_id?: string | null
          temp_zone?: string | null
        }
        Update: {
          aisle_label?: string | null
          created_at?: string
          display_name?: string
          grocery_list_id?: string
          id?: string
          item_state?: Database["public"]["Enums"]["grocery_item_state"]
          normalized_ingredient_id?: string | null
          notes?: string | null
          purchase_required?: boolean
          quantity_display?: string
          sku_id?: string | null
          temp_zone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grocery_list_items_grocery_list_id_fkey"
            columns: ["grocery_list_id"]
            isOneToOne: false
            referencedRelation: "grocery_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      grocery_lists: {
        Row: {
          created_at: string
          estimated_total_cost_cents: number | null
          id: string
          market_accuracy_score: number | null
          plan_id: string
        }
        Insert: {
          created_at?: string
          estimated_total_cost_cents?: number | null
          id?: string
          market_accuracy_score?: number | null
          plan_id: string
        }
        Update: {
          created_at?: string
          estimated_total_cost_cents?: number | null
          id?: string
          market_accuracy_score?: number | null
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "grocery_lists_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: true
            referencedRelation: "finished_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          confidence_score: number | null
          created_at: string
          display_name: string
          id: string
          normalized_base_unit: string | null
          normalized_ingredient_id: string | null
          normalized_quantity_base: number | null
          note: string | null
          quantity_unit: string | null
          quantity_value: number | null
          snapshot_id: string
        }
        Insert: {
          confidence_score?: number | null
          created_at?: string
          display_name: string
          id?: string
          normalized_base_unit?: string | null
          normalized_ingredient_id?: string | null
          normalized_quantity_base?: number | null
          note?: string | null
          quantity_unit?: string | null
          quantity_value?: number | null
          snapshot_id: string
        }
        Update: {
          confidence_score?: number | null
          created_at?: string
          display_name?: string
          id?: string
          normalized_base_unit?: string | null
          normalized_ingredient_id?: string | null
          normalized_quantity_base?: number | null
          note?: string | null
          quantity_unit?: string | null
          quantity_value?: number | null
          snapshot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "inventory_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_snapshots: {
        Row: {
          created_at: string
          id: string
          owner_id: string
          parse_status: string
          parsed_at: string | null
          parser_model: string | null
          preset_id: string | null
          raw_input_text: string
        }
        Insert: {
          created_at?: string
          id?: string
          owner_id: string
          parse_status?: string
          parsed_at?: string | null
          parser_model?: string | null
          preset_id?: string | null
          raw_input_text: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string
          parse_status?: string
          parsed_at?: string | null
          parser_model?: string | null
          preset_id?: string | null
          raw_input_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_snapshots_preset_id_fkey"
            columns: ["preset_id"]
            isOneToOne: false
            referencedRelation: "presets"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_blocks: {
        Row: {
          block_kind: string
          created_at: string
          end_day_index: number | null
          explanation: string | null
          id: string
          label: string
          meal_role: Database["public"]["Enums"]["meal_role"] | null
          plan_id: string
          recipe_id: string | null
          sort_order: number
          start_day_index: number | null
        }
        Insert: {
          block_kind: string
          created_at?: string
          end_day_index?: number | null
          explanation?: string | null
          id?: string
          label: string
          meal_role?: Database["public"]["Enums"]["meal_role"] | null
          plan_id: string
          recipe_id?: string | null
          sort_order: number
          start_day_index?: number | null
        }
        Update: {
          block_kind?: string
          created_at?: string
          end_day_index?: number | null
          explanation?: string | null
          id?: string
          label?: string
          meal_role?: Database["public"]["Enums"]["meal_role"] | null
          plan_id?: string
          recipe_id?: string | null
          sort_order?: number
          start_day_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_blocks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "finished_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_draft_recipes: {
        Row: {
          created_at: string
          draft_id: string
          is_locked: boolean
          pick_source: Database["public"]["Enums"]["recipe_pick_source"]
          recipe_id: string
          selection_order: number
        }
        Insert: {
          created_at?: string
          draft_id: string
          is_locked?: boolean
          pick_source?: Database["public"]["Enums"]["recipe_pick_source"]
          recipe_id: string
          selection_order: number
        }
        Update: {
          created_at?: string
          draft_id?: string
          is_locked?: boolean
          pick_source?: Database["public"]["Enums"]["recipe_pick_source"]
          recipe_id?: string
          selection_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "plan_draft_recipes_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "plan_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_drafts: {
        Row: {
          created_at: string
          id: string
          owner_id: string
          preset_id: string
          selected_recipe_count: number
          status: Database["public"]["Enums"]["draft_status"]
          target_recipe_count: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          owner_id: string
          preset_id: string
          selected_recipe_count?: number
          status?: Database["public"]["Enums"]["draft_status"]
          target_recipe_count: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string
          preset_id?: string
          selected_recipe_count?: number
          status?: Database["public"]["Enums"]["draft_status"]
          target_recipe_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_drafts_preset_id_fkey"
            columns: ["preset_id"]
            isOneToOne: false
            referencedRelation: "presets"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_recipes: {
        Row: {
          batch_multiplier: number
          estimated_meal_uses: number | null
          estimated_servings: number | null
          explanation_json: Json
          leftover_tip_json: Json
          pick_source: Database["public"]["Enums"]["recipe_pick_source"]
          plan_id: string
          recipe_id: string
          sort_order: number
        }
        Insert: {
          batch_multiplier?: number
          estimated_meal_uses?: number | null
          estimated_servings?: number | null
          explanation_json?: Json
          leftover_tip_json?: Json
          pick_source: Database["public"]["Enums"]["recipe_pick_source"]
          plan_id: string
          recipe_id: string
          sort_order: number
        }
        Update: {
          batch_multiplier?: number
          estimated_meal_uses?: number | null
          estimated_servings?: number | null
          explanation_json?: Json
          leftover_tip_json?: Json
          pick_source?: Database["public"]["Enums"]["recipe_pick_source"]
          plan_id?: string
          recipe_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "plan_recipes_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "finished_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_swap_suggestions: {
        Row: {
          created_at: string
          id: string
          incoming_recipe_id: string | null
          ingredient_name: string
          note: string
          outgoing_recipe_id: string | null
          plan_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          incoming_recipe_id?: string | null
          ingredient_name: string
          note: string
          outgoing_recipe_id?: string | null
          plan_id: string
        }
        Update: {
          created_at?: string
          id?: string
          incoming_recipe_id?: string | null
          ingredient_name?: string
          note?: string
          outgoing_recipe_id?: string | null
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_swap_suggestions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "finished_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          details: string | null
          est_minutes: number | null
          id: string
          plan_id: string
          related_block_id: string | null
          sort_order: number
          status: Database["public"]["Enums"]["task_status"]
          title: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          details?: string | null
          est_minutes?: number | null
          id?: string
          plan_id: string
          related_block_id?: string | null
          sort_order: number
          status?: Database["public"]["Enums"]["task_status"]
          title: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          details?: string | null
          est_minutes?: number | null
          id?: string
          plan_id?: string
          related_block_id?: string | null
          sort_order?: number
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_tasks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "finished_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_tasks_related_block_id_fkey"
            columns: ["related_block_id"]
            isOneToOne: false
            referencedRelation: "plan_blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      preset_baseline_items: {
        Row: {
          item_name: string
          preset_id: string
        }
        Insert: {
          item_name: string
          preset_id: string
        }
        Update: {
          item_name?: string
          preset_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preset_baseline_items_preset_id_fkey"
            columns: ["preset_id"]
            isOneToOne: false
            referencedRelation: "presets"
            referencedColumns: ["id"]
          },
        ]
      }
      preset_equipment: {
        Row: {
          equipment_name: string
          preset_id: string
        }
        Insert: {
          equipment_name: string
          preset_id: string
        }
        Update: {
          equipment_name?: string
          preset_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preset_equipment_preset_id_fkey"
            columns: ["preset_id"]
            isOneToOne: false
            referencedRelation: "presets"
            referencedColumns: ["id"]
          },
        ]
      }
      presets: {
        Row: {
          appetite_profile: Database["public"]["Enums"]["appetite_profile"]
          created_at: string
          cuisines: string[]
          dietary_tags: string[]
          eater_count: number
          effort_level: number | null
          excluded_tags: string[]
          goal_tags: string[]
          horizon_days: number
          household_members: Json
          id: string
          max_prep_minutes: number | null
          meal_targets: Json
          name: string
          owner_id: string
          target_recipe_count: number
          updated_at: string
        }
        Insert: {
          appetite_profile?: Database["public"]["Enums"]["appetite_profile"]
          created_at?: string
          cuisines?: string[]
          dietary_tags?: string[]
          eater_count: number
          effort_level?: number | null
          excluded_tags?: string[]
          goal_tags?: string[]
          horizon_days: number
          household_members?: Json
          id?: string
          max_prep_minutes?: number | null
          meal_targets?: Json
          name: string
          owner_id: string
          target_recipe_count: number
          updated_at?: string
        }
        Update: {
          appetite_profile?: Database["public"]["Enums"]["appetite_profile"]
          created_at?: string
          cuisines?: string[]
          dietary_tags?: string[]
          eater_count?: number
          effort_level?: number | null
          excluded_tags?: string[]
          goal_tags?: string[]
          horizon_days?: number
          household_members?: Json
          id?: string
          max_prep_minutes?: number | null
          meal_targets?: Json
          name?: string
          owner_id?: string
          target_recipe_count?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      archive_plan: {
        Args: { p_plan_id: string }
        Returns: Database["planner"]["Tables"]["finished_plans"]["Row"]
        SetofOptions: {
          from: "*"
          to: "finished_plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_next_recipe_embedding_job: {
        Args: { p_worker_id?: string }
        Returns: {
          attempt_count: number
          claimed_at: string
          queued_at: string
          recipe_id: string
        }[]
      }
      delete_my_account: { Args: never; Returns: undefined }
      ensure_active_draft: {
        Args: { p_preset_id: string; p_target_recipe_count: number }
        Returns: string
      }
      ensure_user_entitlement: {
        Args: never
        Returns: Database["billing"]["Tables"]["user_entitlements"]["Row"]
        SetofOptions: {
          from: "*"
          to: "user_entitlements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fail_recipe_embedding_job: {
        Args: {
          p_error: string
          p_provider_status?: number
          p_recipe_id: string
        }
        Returns: undefined
      }
      finish_recipe_embedding_job: {
        Args: {
          p_provider_status?: number
          p_recipe_id: string
          p_request_count: number
          p_token_count: number
        }
        Returns: undefined
      }
      format_recipe_embedding_text: {
        Args: { p_recipe_id: string }
        Returns: string
      }
      format_recipe_ingredient_embedding_text: {
        Args: { p_recipe_id: string }
        Returns: string
      }
      get_onboarding_options: {
        Args: never
        Returns: {
          cuisine_options: string[]
          dietary_options: string[]
          goal_tag_options: string[]
        }[]
      }
      get_recipe_embedding_payload: {
        Args: { p_recipe_id: string }
        Returns: {
          ingredient_text: string
          recipe_text: string
          title: string
        }[]
      }
      get_recipe_embedding_queue_stats: {
        Args: never
        Returns: {
          completed_count: number
          day_requests_used: number
          failed_count: number
          minute_requests_used: number
          minute_tokens_used: number
          oldest_queued_at: string
          queued_count: number
          running_count: number
        }[]
      }
      get_source_report_count: { Args: never; Returns: number }
      ingest_agent_log: {
        Args: {
          p_action_key: string
          p_error?: Json
          p_event_name: string
          p_fallback?: Json
          p_parent_span_id: string
          p_payload?: Json
          p_screen_path: string
          p_session_id: string
          p_source: string
          p_span_id: string
          p_stage: string
          p_status: string
          p_trace_id: string
        }
        Returns: string
      }
      match_recipes: {
        Args: { match_count?: number; query_embedding: string }
        Returns: {
          meal_role: Database["public"]["Enums"]["meal_role"]
          recipe_id: string
          source_url: string
          title: string
          vector_distance: number
        }[]
      }
      rank_recipe_candidates: {
        Args: {
          p_baseline_items?: string[]
          p_cuisine_tags?: string[]
          p_goal_tags?: string[]
          p_ingredient_query_embedding: string
          p_inventory_ingredient_ids?: string[]
          p_match_count?: number
          p_selected_recipe_ids?: string[]
          p_style_query_embedding: string
        }
        Returns: {
          compatibility_score: number
          complementary_variety_score: number
          dish_type_overlap_count: number
          fit_summary: string
          ingredient_distance: number
          ingredient_overlap_count: number
          inventory_overlap_count: number
          meal_role: Database["public"]["Enums"]["meal_role"]
          new_items_count: number
          package_fit_score: number
          reason_json: Json
          recipe_id: string
          source_url: string
          style_distance: number
          title: string
        }[]
      }
      release_recipe_embedding_job: {
        Args: {
          p_delay_seconds?: number
          p_error?: string
          p_recipe_id: string
        }
        Returns: undefined
      }
      report_runtime_issue: {
        Args: {
          p_error?: Json
          p_issue_type: string
          p_message: string
          p_payload?: Json
          p_screen_path: string
          p_session_id: string
          p_severity: string
          p_source: string
          p_title: string
          p_trace_id: string
        }
        Returns: string
      }
      reserve_recipe_embedding_quota: {
        Args: { p_now?: string; p_request_count: number; p_token_count: number }
        Returns: {
          day_requests_remaining: number
          granted: boolean
          minute_requests_remaining: number
          minute_tokens_remaining: number
          retry_after_seconds: number
        }[]
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      start_plan: {
        Args: { p_plan_id: string }
        Returns: Database["planner"]["Tables"]["finished_plans"]["Row"]
        SetofOptions: {
          from: "*"
          to: "finished_plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_current_preset: {
        Args: {
          p_appetite_profile: Database["public"]["Enums"]["appetite_profile"]
          p_baseline_items: string[]
          p_cuisines: string[]
          p_dietary_tags: string[]
          p_eater_count: number
          p_effort_level: number
          p_equipment: string[]
          p_excluded_tags: string[]
          p_goal_tags: string[]
          p_horizon_days: number
          p_household_members: Json
          p_max_prep_minutes: number
          p_meal_targets: Json
          p_name: string
          p_preset_id: string
          p_target_recipe_count: number
        }
        Returns: {
          draft_id: string
          preset_id: string
        }[]
      }
    }
    Enums: {
      appetite_profile: "low" | "normal" | "high"
      billing_plan: "free" | "premium"
      completion_status:
        | "queued"
        | "running"
        | "completed"
        | "failed"
        | "blocked_by_paywall"
        | "needs_repair"
      draft_status: "active" | "ready_for_completion" | "completed" | "archived"
      grocery_item_state: "to_buy" | "owned" | "verified_owned"
      meal_role: "lunch" | "dinner" | "either"
      plan_status: "ready" | "active" | "archived" | "abandoned"
      recipe_content_status:
        | "external_only"
        | "hosted_snapshot"
        | "needs_review"
      recipe_pick_source: "user" | "system" | "swap"
      source_report_status: "open" | "confirmed" | "dismissed"
      source_status: "active" | "review_required" | "broken" | "removed"
      task_status: "pending" | "done" | "skipped"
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
  billing: {
    Enums: {},
  },
  catalog: {
    Enums: {},
  },
  ops: {
    Enums: {},
  },
  planner: {
    Enums: {},
  },
  public: {
    Enums: {
      appetite_profile: ["low", "normal", "high"],
      billing_plan: ["free", "premium"],
      completion_status: [
        "queued",
        "running",
        "completed",
        "failed",
        "blocked_by_paywall",
        "needs_repair",
      ],
      draft_status: ["active", "ready_for_completion", "completed", "archived"],
      grocery_item_state: ["to_buy", "owned", "verified_owned"],
      meal_role: ["lunch", "dinner", "either"],
      plan_status: ["ready", "active", "archived", "abandoned"],
      recipe_content_status: [
        "external_only",
        "hosted_snapshot",
        "needs_review",
      ],
      recipe_pick_source: ["user", "system", "swap"],
      source_report_status: ["open", "confirmed", "dismissed"],
      source_status: ["active", "review_required", "broken", "removed"],
      task_status: ["pending", "done", "skipped"],
    },
  },
} as const
