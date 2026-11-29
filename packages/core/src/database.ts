// Supabase Database Types
// These types match the database schema for type-safe queries

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // The other app in this Supabase project owns the public schema,
  // so every pantry table and function is in the pantry schema.
  pantry: {
    Tables: {
      food_items: {
        Row: {
          id: string
          household_id: string
          name: string
          category: string
          subcategory: string | null
          quantity: number
          quantity_unit: string
          original_quantity: number
          storage_location: string
          purchase_date: string
          expiration_date: string
          expiration_source: string
          freshness_score: number
          barcode: string | null
          gtin: string | null
          brand: string | null
          product_id: string | null
          image_url: string | null
          notes: string | null
          tags: string[]
          added_by: string
          added_via: string
          status: string
          consumed_at: string | null
          role: string | null
          role_source: string | null
          servings: number | null
          touched_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          name: string
          category: string
          subcategory?: string | null
          quantity: number
          quantity_unit: string
          original_quantity: number
          storage_location: string
          purchase_date?: string
          expiration_date: string
          expiration_source: string
          freshness_score?: number
          barcode?: string | null
          gtin?: string | null
          brand?: string | null
          product_id?: string | null
          image_url?: string | null
          notes?: string | null
          tags?: string[]
          added_by: string
          added_via: string
          status?: string
          consumed_at?: string | null
          role?: string | null
          role_source?: string | null
          servings?: number | null
          touched_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          name?: string
          category?: string
          subcategory?: string | null
          quantity?: number
          quantity_unit?: string
          original_quantity?: number
          storage_location?: string
          purchase_date?: string
          expiration_date?: string
          expiration_source?: string
          freshness_score?: number
          barcode?: string | null
          gtin?: string | null
          brand?: string | null
          product_id?: string | null
          image_url?: string | null
          notes?: string | null
          tags?: string[]
          added_by?: string
          added_via?: string
          status?: string
          consumed_at?: string | null
          role?: string | null
          role_source?: string | null
          servings?: number | null
          touched_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      food_usage_log: {
        Row: {
          id: string
          food_item_id: string
          household_id: string
          user_id: string
          action: string
          quantity_changed: number
          quantity_remaining: number
          notes: string | null
          recipe_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          food_item_id: string
          household_id: string
          user_id: string
          action: string
          quantity_changed: number
          quantity_remaining: number
          notes?: string | null
          recipe_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          food_item_id?: string
          household_id?: string
          user_id?: string
          action?: string
          quantity_changed?: number
          quantity_remaining?: number
          notes?: string | null
          recipe_id?: string | null
          created_at?: string
        }
        Relationships: []
      }
      recipes: {
        Row: {
          id: string
          household_id: string | null
          name: string
          description: string | null
          ingredients: Json
          instructions: string[]
          prep_time_minutes: number | null
          cook_time_minutes: number | null
          servings: number | null
          difficulty: string | null
          cuisine: string | null
          tags: string[]
          dietary_info: string[]
          image_url: string | null
          source_url: string | null
          is_favorite: boolean
          times_cooked: number
          last_cooked_at: string | null
          rating: number | null
          notes: string | null
          source: string
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id?: string | null
          name: string
          description?: string | null
          ingredients?: Json
          instructions?: string[]
          prep_time_minutes?: number | null
          cook_time_minutes?: number | null
          servings?: number | null
          difficulty?: string | null
          cuisine?: string | null
          tags?: string[]
          dietary_info?: string[]
          image_url?: string | null
          source_url?: string | null
          is_favorite?: boolean
          times_cooked?: number
          last_cooked_at?: string | null
          rating?: number | null
          notes?: string | null
          source?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string | null
          name?: string
          description?: string | null
          ingredients?: Json
          instructions?: string[]
          prep_time_minutes?: number | null
          cook_time_minutes?: number | null
          servings?: number | null
          difficulty?: string | null
          cuisine?: string | null
          tags?: string[]
          dietary_info?: string[]
          image_url?: string | null
          source_url?: string | null
          is_favorite?: boolean
          times_cooked?: number
          last_cooked_at?: string | null
          rating?: number | null
          notes?: string | null
          source?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      household_members: {
        Row: {
          id: string
          household_id: string
          user_id: string
          role: string
          joined_at: string
        }
        Insert: {
          id?: string
          household_id: string
          user_id: string
          role: string
          joined_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          user_id?: string
          role?: string
          joined_at?: string
        }
        Relationships: []
      }
      households: {
        Row: {
          id: string
          name: string
          invite_code: string
          owner_id: string
          settings: Json
          size: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          invite_code?: string
          owner_id: string
          settings?: Json
          size?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          invite_code?: string
          owner_id?: string
          settings?: Json
          size?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      shopping_list_items: {
        Row: {
          id: string
          shopping_list_id: string
          name: string
          category: string | null
          quantity: number | null
          quantity_unit: string | null
          notes: string | null
          source: string
          source_item_id: string | null
          is_checked: boolean
          checked_by: string | null
          checked_at: string | null
          priority: string
          store: string | null
          aisle: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          shopping_list_id: string
          name: string
          category?: string | null
          quantity?: number | null
          quantity_unit?: string | null
          notes?: string | null
          source: string
          source_item_id?: string | null
          is_checked?: boolean
          checked_by?: string | null
          checked_at?: string | null
          priority?: string
          store?: string | null
          aisle?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          shopping_list_id?: string
          name?: string
          category?: string | null
          quantity?: number | null
          quantity_unit?: string | null
          notes?: string | null
          source?: string
          source_item_id?: string | null
          is_checked?: boolean
          checked_by?: string | null
          checked_at?: string | null
          priority?: string
          store?: string | null
          aisle?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      shopping_lists: {
        Row: {
          id: string
          household_id: string
          name: string
          is_default: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          name: string
          is_default?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          name?: string
          is_default?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      // Added by 20261128000200_sync_tables.sql
      staples: {
        Row: {
          id: string
          household_id: string
          name: string
          category: string
          unit: string
          min_quantity: number
          buy_quantity: number
          daily_use: number | null
          auto_add: boolean
          counted_at: string
          skipped_at: string | null
          role: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          name: string
          category: string
          unit: string
          min_quantity: number
          buy_quantity: number
          daily_use?: number | null
          auto_add?: boolean
          counted_at?: string
          skipped_at?: string | null
          role?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          name?: string
          category?: string
          unit?: string
          min_quantity?: number
          buy_quantity?: number
          daily_use?: number | null
          auto_add?: boolean
          counted_at?: string
          skipped_at?: string | null
          role?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      // Added by 20261128000200_sync_tables.sql
      meal_plan_entries: {
        Row: {
          id: string
          household_id: string
          date: string
          slot: string
          recipe_id: string
          servings: number
          status: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          date: string
          slot: string
          recipe_id: string
          servings: number
          status?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          date?: string
          slot?: string
          recipe_id?: string
          servings?: number
          status?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      // Added by 20261128000200_sync_tables.sql
      allergy_profiles: {
        Row: {
          id: string
          household_id: string
          name: string
          color: string
          allergens: Json
          custom_avoids: Json | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          name: string
          color: string
          allergens?: Json
          custom_avoids?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          name?: string
          color?: string
          allergens?: Json
          custom_avoids?: Json | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      // Added by 20261128000200_sync_tables.sql
      allergy_saved_products: {
        Row: {
          id: string
          household_id: string
          gtin: string
          list: string
          name: string | null
          brand: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          gtin: string
          list: string
          name?: string | null
          brand?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          gtin?: string
          list?: string
          name?: string | null
          brand?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      // Added by 20261128000200_sync_tables.sql
      allergy_scans: {
        Row: {
          id: string
          household_id: string
          gtin: string
          overall: string
          name: string | null
          brand: string | null
          scanned_at: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          gtin: string
          overall: string
          name?: string | null
          brand?: string | null
          scanned_at?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          gtin?: string
          overall?: string
          name?: string | null
          brand?: string | null
          scanned_at?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          id: string
          display_name: string
          avatar_url: string | null
          preferences: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          display_name: string
          avatar_url?: string | null
          preferences?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          display_name?: string
          avatar_url?: string | null
          preferences?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_freshness_score: {
        Args: {
          purchase_date: string
          expiration_date: string
        }
        Returns: number
      }
      // Creates the signed-in user's profile, household, owner membership and
      // default shopping list if they are missing. Returns the household id.
      ensure_user_setup: {
        Args: Record<string, never>
        Returns: string
      }
      join_household_by_invite: {
        Args: {
          p_invite_code: string
        }
        Returns: string
      }
      leave_household: {
        Args: Record<string, never>
        Returns: string
      }
      regenerate_invite_code: {
        Args: {
          p_household_id: string
        }
        Returns: string | null
      }
      set_household_member_role: {
        Args: {
          p_member_id: string
          p_role: string
        }
        Returns: Database['pantry']['Tables']['household_members']['Row']
      }
      transfer_household_ownership: {
        Args: {
          p_member_id: string
        }
        Returns: Database['pantry']['Tables']['household_members']['Row']
      }
      update_all_freshness_scores: {
        Args: Record<string, never>
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

// Helper types for easier usage
export type Tables<T extends keyof Database['pantry']['Tables']> = Database['pantry']['Tables'][T]['Row']
export type InsertTables<T extends keyof Database['pantry']['Tables']> = Database['pantry']['Tables'][T]['Insert']
export type UpdateTables<T extends keyof Database['pantry']['Tables']> = Database['pantry']['Tables'][T]['Update']
