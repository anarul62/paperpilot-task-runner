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
      admin_devices: {
        Row: {
          created_at: string
          device_id: string
          fails: number
          hardware_key: string
          label: string
          last_login: string | null
          last_seen: string
          locked: boolean
          owner: boolean
          serial: string | null
          user_agent: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string
          fails?: number
          hardware_key?: string
          label?: string
          last_login?: string | null
          last_seen?: string
          locked?: boolean
          owner?: boolean
          serial?: string | null
          user_agent?: string
        }
        Update: {
          created_at?: string
          device_id?: string
          fails?: number
          hardware_key?: string
          label?: string
          last_login?: string | null
          last_seen?: string
          locked?: boolean
          owner?: boolean
          serial?: string | null
          user_agent?: string
        }
        Relationships: []
      }
      admin_master: {
        Row: {
          id: string
          password_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          password_hash?: string
          updated_at?: string
        }
        Update: {
          id?: string
          password_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_users: {
        Row: {
          active: boolean
          created_at: string
          id: string
          password_hash: string
          permissions: string[]
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          password_hash?: string
          permissions?: string[]
          updated_at?: string
          username?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          password_hash?: string
          permissions?: string[]
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      agent_settings: {
        Row: {
          id: string
          referral_bonus: number
          referral_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          referral_bonus?: number
          referral_enabled?: boolean
          updated_at?: string
        }
        Update: {
          id?: string
          referral_bonus?: number
          referral_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      app_accounts: {
        Row: {
          agent_bonus: number | null
          agent_salary: number
          agent_salary_type: string
          balance: number
          cashout_charge: number | null
          created_at: string
          demo: boolean
          email: string | null
          id: string
          is_agent: boolean
          joined: string
          last_seen: string
          manual_deposit_blocked: boolean
          nickname: string
          password: string
          phone: string
          referral_earned: number
          referred_by: string
          test_account: boolean
          uid: string
          updated_at: string
          user_id: string | null
          wallet: string
          wallets: NonNullable<Json>
          withdrawal_block_message: string
          withdrawal_blocked: boolean
        }
        ComputedFields: never
        Insert: {
          agent_bonus?: number | null
          agent_salary?: number
          agent_salary_type?: string
          balance?: number
          cashout_charge?: number | null
          created_at?: string
          demo?: boolean
          email?: string | null
          id?: string
          is_agent?: boolean
          joined?: string
          last_seen?: string
          manual_deposit_blocked?: boolean
          nickname?: string
          password?: string
          phone?: string
          referral_earned?: number
          referred_by?: string
          test_account?: boolean
          uid?: string
          updated_at?: string
          user_id?: string | null
          wallet?: string
          wallets?: NonNullable<Json>
          withdrawal_block_message?: string
          withdrawal_blocked?: boolean
        }
        Update: {
          agent_bonus?: number | null
          agent_salary?: number
          agent_salary_type?: string
          balance?: number
          cashout_charge?: number | null
          created_at?: string
          demo?: boolean
          email?: string | null
          id?: string
          is_agent?: boolean
          joined?: string
          last_seen?: string
          manual_deposit_blocked?: boolean
          nickname?: string
          password?: string
          phone?: string
          referral_earned?: number
          referred_by?: string
          test_account?: boolean
          uid?: string
          updated_at?: string
          user_id?: string | null
          wallet?: string
          wallets?: NonNullable<Json>
          withdrawal_block_message?: string
          withdrawal_blocked?: boolean
        }
        Relationships: []
      }
      deposit_orders: {
        Row: {
          amount: number
          approved_by: string
          callback_msg: string | null
          client_uid: string
          created_at: string
          credited: boolean
          id: string
          method_label: string
          order_sn: string
          paid_at: string | null
          paid_money: number | null
          pay_url: string | null
          pay_wallet: string
          phone: string
          status: string
          trade_type: string
          trx_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          approved_by?: string
          callback_msg?: string | null
          client_uid?: string
          created_at?: string
          credited?: boolean
          id?: string
          method_label?: string
          order_sn?: string
          paid_at?: string | null
          paid_money?: number | null
          pay_url?: string | null
          pay_wallet?: string
          phone?: string
          status?: string
          trade_type?: string
          trx_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number
          approved_by?: string
          callback_msg?: string | null
          client_uid?: string
          created_at?: string
          credited?: boolean
          id?: string
          method_label?: string
          order_sn?: string
          paid_at?: string | null
          paid_money?: number | null
          pay_url?: string | null
          pay_wallet?: string
          phone?: string
          status?: string
          trade_type?: string
          trx_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      finance_bot_logs: {
        Row: {
          amount: number
          created_at: string
          error: string
          event: string
          id: string
          kind: string
          order_sn: string
          status: string
          uid: string
          withdraw_type: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          error?: string
          event?: string
          id?: string
          kind?: string
          order_sn?: string
          status?: string
          uid?: string
          withdraw_type?: string
        }
        Update: {
          amount?: number
          created_at?: string
          error?: string
          event?: string
          id?: string
          kind?: string
          order_sn?: string
          status?: string
          uid?: string
          withdraw_type?: string
        }
        Relationships: []
      }
      finance_bot_settings: {
        Row: {
          bot_token: string
          chat_id: string
          deposit_enabled: boolean
          id: string
          started_at: string | null
          updated_at: string
          withdrawal_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          bot_token?: string
          chat_id?: string
          deposit_enabled?: boolean
          id?: string
          started_at?: string | null
          updated_at?: string
          withdrawal_enabled?: boolean
        }
        Update: {
          bot_token?: string
          chat_id?: string
          deposit_enabled?: boolean
          id?: string
          started_at?: string | null
          updated_at?: string
          withdrawal_enabled?: boolean
        }
        Relationships: []
      }
      game_bet_logs: {
        Row: {
          balance_after: number
          balance_before: number
          bet_amount: number
          created_at: string
          currency_code: string
          game_code: string
          game_round: string
          id: string
          phone: string
          profit_loss: number
          serial_number: string | null
          user_id: string
          win_amount: number
        }
        ComputedFields: never
        Insert: {
          balance_after?: number
          balance_before?: number
          bet_amount?: number
          created_at?: string
          currency_code?: string
          game_code?: string
          game_round?: string
          id?: string
          phone?: string
          profit_loss?: number
          serial_number?: string | null
          user_id: string
          win_amount?: number
        }
        Update: {
          balance_after?: number
          balance_before?: number
          bet_amount?: number
          created_at?: string
          currency_code?: string
          game_code?: string
          game_round?: string
          id?: string
          phone?: string
          profit_loss?: number
          serial_number?: string | null
          user_id?: string
          win_amount?: number
        }
        Relationships: []
      }
      member_notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          read: boolean
          title: string
          uid: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          read?: boolean
          title?: string
          uid?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read?: boolean
          title?: string
          uid?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      page_seo: {
        Row: {
          brand_name: string
          content: string
          cta_label: string
          cta_url: string
          description: string
          enabled: boolean
          heading: string
          image_url: string
          keywords: string
          label: string
          logo_url: string
          path: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_name?: string
          content?: string
          cta_label?: string
          cta_url?: string
          description?: string
          enabled?: boolean
          heading?: string
          image_url?: string
          keywords?: string
          label?: string
          logo_url?: string
          path?: string
          title?: string
          updated_at?: string
        }
        Update: {
          brand_name?: string
          content?: string
          cta_label?: string
          cta_url?: string
          description?: string
          enabled?: boolean
          heading?: string
          image_url?: string
          keywords?: string
          label?: string
          logo_url?: string
          path?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      pay_settings: {
        Row: {
          api_url: string
          app_id: string
          astro_api_url: string
          astro_merchant_key: string
          astro_secret_key: string
          deposit_config: NonNullable<Json>
          gateway_enabled: boolean
          id: string
          lg_api_url: string
          lg_app_id: string
          lg_secret_key: string
          lg_trade_bkash: string
          lg_trade_nagad: string
          manual_bkash_enabled: boolean
          manual_bkash_number: string
          manual_bkash_pool: string
          manual_bkash_random: boolean
          manual_enabled: boolean
          manual_nagad_enabled: boolean
          manual_nagad_number: string
          manual_nagad_pool: string
          manual_nagad_random: boolean
          merchant_name: string
          normal_enabled: boolean
          order_bkash: number
          order_nagad: number
          order_sm_bkash: number
          order_sm_nagad: number
          pk_gateways: NonNullable<Json>
          provider: string
          secret_key: string
          trade_bkash: string
          trade_inrupi: string
          trade_nagad: string
          updated_at: string
          withdraw_methods: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          api_url?: string
          app_id?: string
          astro_api_url?: string
          astro_merchant_key?: string
          astro_secret_key?: string
          deposit_config?: NonNullable<Json>
          gateway_enabled?: boolean
          id?: string
          lg_api_url?: string
          lg_app_id?: string
          lg_secret_key?: string
          lg_trade_bkash?: string
          lg_trade_nagad?: string
          manual_bkash_enabled?: boolean
          manual_bkash_number?: string
          manual_bkash_pool?: string
          manual_bkash_random?: boolean
          manual_enabled?: boolean
          manual_nagad_enabled?: boolean
          manual_nagad_number?: string
          manual_nagad_pool?: string
          manual_nagad_random?: boolean
          merchant_name?: string
          normal_enabled?: boolean
          order_bkash?: number
          order_nagad?: number
          order_sm_bkash?: number
          order_sm_nagad?: number
          pk_gateways?: NonNullable<Json>
          provider?: string
          secret_key?: string
          trade_bkash?: string
          trade_inrupi?: string
          trade_nagad?: string
          updated_at?: string
          withdraw_methods?: NonNullable<Json>
        }
        Update: {
          api_url?: string
          app_id?: string
          astro_api_url?: string
          astro_merchant_key?: string
          astro_secret_key?: string
          deposit_config?: NonNullable<Json>
          gateway_enabled?: boolean
          id?: string
          lg_api_url?: string
          lg_app_id?: string
          lg_secret_key?: string
          lg_trade_bkash?: string
          lg_trade_nagad?: string
          manual_bkash_enabled?: boolean
          manual_bkash_number?: string
          manual_bkash_pool?: string
          manual_bkash_random?: boolean
          manual_enabled?: boolean
          manual_nagad_enabled?: boolean
          manual_nagad_number?: string
          manual_nagad_pool?: string
          manual_nagad_random?: boolean
          merchant_name?: string
          normal_enabled?: boolean
          order_bkash?: number
          order_nagad?: number
          order_sm_bkash?: number
          order_sm_nagad?: number
          pk_gateways?: NonNullable<Json>
          provider?: string
          secret_key?: string
          trade_bkash?: string
          trade_inrupi?: string
          trade_nagad?: string
          updated_at?: string
          withdraw_methods?: NonNullable<Json>
        }
        Relationships: []
      }
      payment_types: {
        Row: {
          active: boolean
          code: string
          deleted: boolean
          icon_url: string
          icon_url2: string
          max_price: number
          min_price: number
          name: string
          pay_id: number
          rifts: number
          sort: number
          system_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code?: string
          deleted?: boolean
          icon_url?: string
          icon_url2?: string
          max_price?: number
          min_price?: number
          name?: string
          pay_id?: number
          rifts?: number
          sort?: number
          system_name?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          deleted?: boolean
          icon_url?: string
          icon_url2?: string
          max_price?: number
          min_price?: number
          name?: string
          pay_id?: number
          rifts?: number
          sort?: number
          system_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      send_money_logs: {
        Row: {
          amount: number
          client_uid: string
          created_at: string
          expired_at: string | null
          id: string
          method: string
          opened_at: string
          phone: string
          session_id: string
          submitted_at: string | null
          trx_id: string
          user_id: string | null
          wallet: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          client_uid?: string
          created_at?: string
          expired_at?: string | null
          id?: string
          method?: string
          opened_at?: string
          phone?: string
          session_id?: string
          submitted_at?: string | null
          trx_id?: string
          user_id?: string | null
          wallet?: string
        }
        Update: {
          amount?: number
          client_uid?: string
          created_at?: string
          expired_at?: string | null
          id?: string
          method?: string
          opened_at?: string
          phone?: string
          session_id?: string
          submitted_at?: string | null
          trx_id?: string
          user_id?: string | null
          wallet?: string
        }
        Relationships: []
      }
      site_config: {
        Row: {
          api_exit_url: string
          api_get_game_url: string
          api_key: string
          api_provider_url: string
          api_secret_key: string
          apk_url: string
          apk_version: string
          banners: NonNullable<Json>
          block_amount: number
          block_enabled: boolean
          block_message: string
          game_launch_url: string
          global_reset_at: string | null
          gsc_files: NonNullable<Json>
          gsc_meta_tags: string
          icon_url: string
          id: string
          logo_url: string
          seo_enabled: boolean
          seo_keywords: string
          site_domain: string
          site_name: string
          splash_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_exit_url?: string
          api_get_game_url?: string
          api_key?: string
          api_provider_url?: string
          api_secret_key?: string
          apk_url?: string
          apk_version?: string
          banners?: NonNullable<Json>
          block_amount?: number
          block_enabled?: boolean
          block_message?: string
          game_launch_url?: string
          global_reset_at?: string | null
          gsc_files?: NonNullable<Json>
          gsc_meta_tags?: string
          icon_url?: string
          id?: string
          logo_url?: string
          seo_enabled?: boolean
          seo_keywords?: string
          site_domain?: string
          site_name?: string
          splash_url?: string
          updated_at?: string
        }
        Update: {
          api_exit_url?: string
          api_get_game_url?: string
          api_key?: string
          api_provider_url?: string
          api_secret_key?: string
          apk_url?: string
          apk_version?: string
          banners?: NonNullable<Json>
          block_amount?: number
          block_enabled?: boolean
          block_message?: string
          game_launch_url?: string
          global_reset_at?: string | null
          gsc_files?: NonNullable<Json>
          gsc_meta_tags?: string
          icon_url?: string
          id?: string
          logo_url?: string
          seo_enabled?: boolean
          seo_keywords?: string
          site_domain?: string
          site_name?: string
          splash_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_games: {
        Row: {
          category: string
          created_at: string
          game_id: string
          hot: boolean
          id: string
          image_url: string
          launch_url: string
          locked: boolean
          name: string
          sort_order: number
          updated_at: string
          vendor_code: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          game_id?: string
          hot?: boolean
          id?: string
          image_url?: string
          launch_url?: string
          locked?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
          vendor_code?: string
        }
        Update: {
          category?: string
          created_at?: string
          game_id?: string
          hot?: boolean
          id?: string
          image_url?: string
          launch_url?: string
          locked?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
          vendor_code?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          images: string[]
          read_by_admin: boolean
          read_by_user: boolean
          sender: string
          ticket_id: string | null
          topic: string
          uid: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          images?: string[]
          read_by_admin?: boolean
          read_by_user?: boolean
          sender?: string
          ticket_id?: string | null
          topic?: string
          uid?: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          images?: string[]
          read_by_admin?: boolean
          read_by_user?: boolean
          sender?: string
          ticket_id?: string | null
          topic?: string
          uid?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          id: string
          last_message: string
          last_message_at: string
          last_sender: string
          session_id: string
          status: string
          ticket_no: string
          topic: string
          uid: string
          unread_admin: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          id?: string
          last_message?: string
          last_message_at?: string
          last_sender?: string
          session_id?: string
          status?: string
          ticket_no?: string
          topic?: string
          uid: string
          unread_admin?: number
          user_id?: string | null
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          id?: string
          last_message?: string
          last_message_at?: string
          last_sender?: string
          session_id?: string
          status?: string
          ticket_no?: string
          topic?: string
          uid?: string
          unread_admin?: number
          user_id?: string | null
        }
        Relationships: []
      }
      usdt_settings: {
        Row: {
          addresses: NonNullable<Json>
          bonus: number
          enabled: boolean
          extra: NonNullable<Json>
          id: string
          rate: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addresses?: NonNullable<Json>
          bonus?: number
          enabled?: boolean
          extra?: NonNullable<Json>
          id?: string
          rate?: number
          updated_at?: string
        }
        Update: {
          addresses?: NonNullable<Json>
          bonus?: number
          enabled?: boolean
          extra?: NonNullable<Json>
          id?: string
          rate?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: string
          user_id: string
        }
        Update: {
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      website_settings: {
        Row: {
          banners: NonNullable<Json>
          id: string
          logo_url: string
          notice_text: string
          site_name: string
        }
        ComputedFields: never
        Insert: {
          banners?: NonNullable<Json>
          id?: string
          logo_url?: string
          notice_text?: string
          site_name?: string
        }
        Update: {
          banners?: NonNullable<Json>
          id?: string
          logo_url?: string
          notice_text?: string
          site_name?: string
        }
        Relationships: []
      }
      withdrawal_requests: {
        Row: {
          amount: number
          channel: string
          created_at: string
          id: string
          order_sn: string
          phone: string
          remark: string
          status: string
          updated_at: string
          user_id: string | null
          wallet: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          channel?: string
          created_at?: string
          id?: string
          order_sn?: string
          phone?: string
          remark?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          wallet?: string
        }
        Update: {
          amount?: number
          channel?: string
          created_at?: string
          id?: string
          order_sn?: string
          phone?: string
          remark?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          wallet?: string
        }
        Relationships: []
      }
      withdrawal_resets: {
        Row: {
          created_at: string
          phone: string
          reset_at: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          phone?: string
          reset_at?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          phone?: string
          reset_at?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      support_dashboard_counts: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      support_post_message: {
        Args: {
          p_body: string
          p_images: string[]
          p_sender: string
          p_ticket_id?: string
          p_topic: string
          p_uid: string
          p_user_id: string
        }
        Returns: Json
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
    Enums: {},
  },
} as const
