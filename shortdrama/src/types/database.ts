// Mirrors supabase/migrations. Keep in sync, or regenerate with:
//   npx supabase gen types typescript --project-id <ref> > src/types/database.ts
// (then re-add the helper aliases at the bottom).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamp = string;

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "13";
  };
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          username: string | null;
          avatar_url: string | null;
          role: Database["public"]["Enums"]["user_role"];
          is_blocked: boolean;
          created_at: Timestamp;
          updated_at: Timestamp;
        };
        Insert: never;
        Update: {
          username?: string | null;
          avatar_url?: string | null;
        };
        Relationships: [];
      };
      genres: {
        Row: {
          id: string;
          name: string;
          slug: string;
          sort_order: number;
          created_at: Timestamp;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          sort_order?: number;
          created_at?: Timestamp;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          sort_order?: number;
          created_at?: Timestamp;
        };
        Relationships: [];
      };
      series: {
        Row: {
          id: string;
          slug: string;
          title: string;
          description: string | null;
          poster_url: string | null;
          status: Database["public"]["Enums"]["series_status"];
          is_published: boolean;
          is_featured: boolean;
          sort_order: number;
          views_count: number;
          episodes_count: number;
          published_at: Timestamp | null;
          created_at: Timestamp;
          updated_at: Timestamp;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          description?: string | null;
          poster_url?: string | null;
          status?: Database["public"]["Enums"]["series_status"];
          is_published?: boolean;
          is_featured?: boolean;
          sort_order?: number;
        };
        Update: {
          slug?: string;
          title?: string;
          description?: string | null;
          poster_url?: string | null;
          status?: Database["public"]["Enums"]["series_status"];
          is_published?: boolean;
          is_featured?: boolean;
          sort_order?: number;
        };
        Relationships: [];
      };
      series_genres: {
        Row: {
          series_id: string;
          genre_id: string;
          position: number;
        };
        Insert: {
          series_id: string;
          genre_id: string;
          position?: number;
        };
        Update: {
          series_id?: string;
          genre_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "series_genres_series_id_fkey";
            columns: ["series_id"];
            isOneToOne: false;
            referencedRelation: "series";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "series_genres_genre_id_fkey";
            columns: ["genre_id"];
            isOneToOne: false;
            referencedRelation: "genres";
            referencedColumns: ["id"];
          },
        ];
      };
      episodes: {
        Row: {
          id: string;
          series_id: string;
          episode_number: number;
          title: string | null;
          description: string | null;
          thumbnail_url: string | null;
          duration_seconds: number;
          access_type: Database["public"]["Enums"]["access_type"];
          price: number;
          is_published: boolean;
          views_count: number;
          created_at: Timestamp;
          updated_at: Timestamp;
        };
        Insert: {
          id?: string;
          series_id: string;
          episode_number: number;
          title?: string | null;
          description?: string | null;
          thumbnail_url?: string | null;
          duration_seconds?: number;
          access_type?: Database["public"]["Enums"]["access_type"];
          price?: number;
          is_published?: boolean;
        };
        Update: {
          series_id?: string;
          episode_number?: number;
          title?: string | null;
          description?: string | null;
          thumbnail_url?: string | null;
          duration_seconds?: number;
          access_type?: Database["public"]["Enums"]["access_type"];
          price?: number;
          is_published?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "episodes_series_id_fkey";
            columns: ["series_id"];
            isOneToOne: false;
            referencedRelation: "series";
            referencedColumns: ["id"];
          },
        ];
      };
      episode_sources: {
        Row: {
          episode_id: string;
          kind: Database["public"]["Enums"]["video_source_kind"];
          storage_path: string | null;
          external_url: string | null;
          mime_type: string | null;
          size_bytes: number | null;
          updated_at: Timestamp;
        };
        Insert: {
          episode_id: string;
          kind: Database["public"]["Enums"]["video_source_kind"];
          storage_path?: string | null;
          external_url?: string | null;
          mime_type?: string | null;
          size_bytes?: number | null;
        };
        Update: {
          kind?: Database["public"]["Enums"]["video_source_kind"];
          storage_path?: string | null;
          external_url?: string | null;
          mime_type?: string | null;
          size_bytes?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "episode_sources_episode_id_fkey";
            columns: ["episode_id"];
            isOneToOne: true;
            referencedRelation: "episodes";
            referencedColumns: ["id"];
          },
        ];
      };
      home_sections: {
        Row: {
          id: string;
          title: string;
          kind: Database["public"]["Enums"]["home_section_kind"];
          genre_id: string | null;
          item_limit: number;
          sort_order: number;
          is_active: boolean;
          created_at: Timestamp;
          updated_at: Timestamp;
        };
        Insert: {
          id?: string;
          title: string;
          kind: Database["public"]["Enums"]["home_section_kind"];
          genre_id?: string | null;
          item_limit?: number;
          sort_order?: number;
          is_active?: boolean;
        };
        Update: {
          title?: string;
          kind?: Database["public"]["Enums"]["home_section_kind"];
          genre_id?: string | null;
          item_limit?: number;
          sort_order?: number;
          is_active?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "home_sections_genre_id_fkey";
            columns: ["genre_id"];
            isOneToOne: false;
            referencedRelation: "genres";
            referencedColumns: ["id"];
          },
        ];
      };
      home_section_items: {
        Row: {
          section_id: string;
          series_id: string;
          sort_order: number;
        };
        Insert: {
          section_id: string;
          series_id: string;
          sort_order?: number;
        };
        Update: {
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "home_section_items_section_id_fkey";
            columns: ["section_id"];
            isOneToOne: false;
            referencedRelation: "home_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "home_section_items_series_id_fkey";
            columns: ["series_id"];
            isOneToOne: false;
            referencedRelation: "series";
            referencedColumns: ["id"];
          },
        ];
      };
      watch_progress: {
        Row: {
          id: string;
          user_id: string;
          series_id: string;
          episode_id: string;
          position_seconds: number;
          completion_percent: number;
          is_completed: boolean;
          updated_at: Timestamp;
        };
        Insert: {
          id?: string;
          user_id: string;
          series_id: string;
          episode_id: string;
          position_seconds?: number;
          completion_percent?: number;
          is_completed?: boolean;
        };
        Update: {
          position_seconds?: number;
          completion_percent?: number;
          is_completed?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "watch_progress_episode_fk";
            columns: ["episode_id", "series_id"];
            isOneToOne: false;
            referencedRelation: "episodes";
            referencedColumns: ["id", "series_id"];
          },
        ];
      };
      favorites: {
        Row: {
          id: string;
          user_id: string;
          series_id: string;
          created_at: Timestamp;
        };
        Insert: {
          id?: string;
          user_id: string;
          series_id: string;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "favorites_series_id_fkey";
            columns: ["series_id"];
            isOneToOne: false;
            referencedRelation: "series";
            referencedColumns: ["id"];
          },
        ];
      };
      watch_history: {
        Row: {
          id: string;
          user_id: string | null;
          series_id: string;
          episode_id: string;
          watched_at: Timestamp;
          completed_at: Timestamp | null;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "watch_history_episode_fk";
            columns: ["episode_id", "series_id"];
            isOneToOne: false;
            referencedRelation: "episodes";
            referencedColumns: ["id", "series_id"];
          },
        ];
      };
      user_wallets: {
        Row: {
          id: string;
          user_id: string;
          balance: number;
          updated_at: Timestamp;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      transactions: {
        Row: {
          id: string;
          user_id: string;
          amount: number;
          transaction_type: Database["public"]["Enums"]["transaction_type"];
          description: string | null;
          episode_id: string | null;
          balance_after: number | null;
          external_ref: string | null;
          created_at: Timestamp;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      episode_unlocks: {
        Row: {
          id: string;
          user_id: string;
          episode_id: string;
          method: Database["public"]["Enums"]["unlock_method"];
          transaction_id: string | null;
          created_at: Timestamp;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          plan: string;
          status: Database["public"]["Enums"]["subscription_status"];
          current_period_end: Timestamp;
          external_ref: string | null;
          created_at: Timestamp;
          updated_at: Timestamp;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin: { Args: never; Returns: boolean };
      is_active_user: { Args: never; Returns: boolean };
      episode_access_status: {
        Args: { p_episode_id: string };
        Returns: string;
      };
      series_episode_access: {
        Args: { p_series_id: string };
        Returns: { episode_id: string; status: string }[];
      };
      get_episode_source: {
        Args: { p_episode_id: string };
        Returns: {
          status: string;
          kind: Database["public"]["Enums"]["video_source_kind"] | null;
          storage_path: string | null;
          external_url: string | null;
          mime_type: string | null;
        }[];
      };
      record_episode_view: {
        Args: { p_episode_id: string };
        Returns: string;
      };
      complete_episode_view: {
        Args: { p_view_id: string };
        Returns: undefined;
      };
      get_continue_watching: {
        Args: { p_limit?: number };
        Returns: {
          series_id: string;
          episode_id: string;
          episode_number: number;
          position_seconds: number;
          completion_percent: number;
          is_completed: boolean;
          updated_at: Timestamp;
        }[];
      };
      get_trending_series_ids: {
        Args: { p_days?: number; p_limit?: number };
        Returns: { series_id: string; recent_views: number }[];
      };
      admin_list_users: {
        Args: { p_search?: string | null; p_limit?: number; p_offset?: number };
        Returns: {
          id: string;
          email: string | null;
          username: string | null;
          avatar_url: string | null;
          role: Database["public"]["Enums"]["user_role"];
          is_blocked: boolean;
          created_at: Timestamp;
          episodes_watched: number;
          total_count: number;
        }[];
      };
      admin_set_user_blocked: {
        Args: { p_user_id: string; p_blocked: boolean };
        Returns: undefined;
      };
      admin_set_user_role: {
        Args: { p_user_id: string; p_role: Database["public"]["Enums"]["user_role"] };
        Returns: undefined;
      };
      admin_reorder_episodes: {
        Args: { p_series_id: string; p_episode_ids: string[] };
        Returns: undefined;
      };
      admin_reorder_series: {
        Args: { p_series_ids: string[] };
        Returns: undefined;
      };
      admin_reorder_home_sections: {
        Args: { p_section_ids: string[] };
        Returns: undefined;
      };
      admin_dashboard_stats: {
        Args: never;
        Returns: Json;
      };
    };
    Enums: {
      user_role: "user" | "admin";
      series_status: "ongoing" | "completed";
      access_type: "free" | "locked" | "subscription" | "coins";
      transaction_type: "top_up" | "purchase" | "refund" | "bonus" | "adjustment";
      unlock_method: "coins" | "subscription" | "admin_grant" | "promo";
      subscription_status: "active" | "canceled" | "expired";
      video_source_kind: "storage" | "external" | "hls";
      home_section_kind:
        | "popular"
        | "new"
        | "most_viewed"
        | "recommended"
        | "featured"
        | "continue_watching"
        | "genre";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];

export type Profile = Tables<"profiles">;
export type Genre = Tables<"genres">;
export type Series = Tables<"series">;
export type Episode = Tables<"episodes">;
export type AccessType = Enums<"access_type">;
export type UserRole = Enums<"user_role">;

/** Result of episode_access_status() / get_episode_source(). */
export type EpisodeAccessStatus = "ok" | "locked" | "login_required" | "not_found" | "no_source";
