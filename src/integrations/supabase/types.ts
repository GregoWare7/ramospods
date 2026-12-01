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
      customers: {
        Row: {
          asaas_customer_id: string | null
          cpf: string
          created_at: string
          email: string | null
          id: string
          nome: string
          telefone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asaas_customer_id?: string | null
          cpf: string
          created_at?: string
          email?: string | null
          id?: string
          nome: string
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          asaas_customer_id?: string | null
          cpf?: string
          created_at?: string
          email?: string | null
          id?: string
          nome?: string
          telefone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      delivery_regions: {
        Row: {
          ativo: boolean
          bairros: string[]
          cep_fim: string | null
          cep_inicio: string | null
          created_at: string
          frete_gratis_acima: number | null
          id: string
          nome: string
          ordem: number
          prazo: string
          taxa: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          bairros?: string[]
          cep_fim?: string | null
          cep_inicio?: string | null
          created_at?: string
          frete_gratis_acima?: number | null
          id?: string
          nome: string
          ordem?: number
          prazo?: string
          taxa?: number
        }
        Update: {
          ativo?: boolean
          bairros?: string[]
          cep_fim?: string | null
          cep_inicio?: string | null
          created_at?: string
          frete_gratis_acima?: number | null
          id?: string
          nome?: string
          ordem?: number
          prazo?: string
          taxa?: number
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          nome: string
          order_id: string
          preco_unitario: number
          produto_id: string | null
          quantidade: number
          sabor_id: string | null
          sabor_nome: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          nome: string
          order_id: string
          preco_unitario: number
          produto_id?: string | null
          quantidade: number
          sabor_id?: string | null
          sabor_nome?: string | null
        }
        Update: {
          id?: string
          nome?: string
          order_id?: string
          preco_unitario?: number
          produto_id?: string | null
          quantidade?: number
          sabor_id?: string | null
          sabor_nome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          asaas_payment_id: string | null
          asaas_status: string | null
          bairro: string | null
          cep: string | null
          created_at: string
          customer_id: string | null
          distancia_km: number | null
          endereco: string | null
          forma_pagamento: string
          frete: number
          fulfillment_status: string
          id: string
          invoice_url: string | null
          last_checked_at: string | null
          lat: number | null
          lng: number | null
          numero: number
          observacoes: string | null
          paid_at: string | null
          prazo: string | null
          public_token: string
          region_id: string | null
          region_nome: string | null
          status: string
          subtotal: number
          tipo_entrega: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asaas_payment_id?: string | null
          asaas_status?: string | null
          bairro?: string | null
          cep?: string | null
          created_at?: string
          customer_id?: string | null
          distancia_km?: number | null
          endereco?: string | null
          forma_pagamento: string
          frete?: number
          fulfillment_status?: string
          id?: string
          invoice_url?: string | null
          last_checked_at?: string | null
          lat?: number | null
          lng?: number | null
          numero?: number
          observacoes?: string | null
          paid_at?: string | null
          prazo?: string | null
          public_token?: string
          region_id?: string | null
          region_nome?: string | null
          status?: string
          subtotal: number
          tipo_entrega: string
          total: number
          updated_at?: string
        }
        Update: {
          asaas_payment_id?: string | null
          asaas_status?: string | null
          bairro?: string | null
          cep?: string | null
          created_at?: string
          customer_id?: string | null
          distancia_km?: number | null
          endereco?: string | null
          forma_pagamento?: string
          frete?: number
          fulfillment_status?: string
          id?: string
          invoice_url?: string | null
          last_checked_at?: string | null
          lat?: number | null
          lng?: number | null
          numero?: number
          observacoes?: string | null
          paid_at?: string | null
          prazo?: string | null
          public_token?: string
          region_id?: string | null
          region_nome?: string | null
          status?: string
          subtotal?: number
          tipo_entrega?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "delivery_regions"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          created_at: string
          event: string
          id: string
          order_id: string | null
          payment_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id: string
          order_id?: string | null
          payment_id?: string | null
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          order_id?: string | null
          payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          categoria: string
          created_at: string
          descricao: string | null
          disponivel: boolean
          id: string
          imagem_url: string | null
          marca: string
          nome: string
          ordem: number
          preco: number
          puffs: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          descricao?: string | null
          disponivel?: boolean
          id?: string
          imagem_url?: string | null
          marca: string
          nome: string
          ordem?: number
          preco: number
          puffs?: string | null
          updated_at?: string
        }
        Update: {
          categoria?: string
          created_at?: string
          descricao?: string | null
          disponivel?: boolean
          id?: string
          imagem_url?: string | null
          marca?: string
          nome?: string
          ordem?: number
          preco?: number
          puffs?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sabores: {
        Row: {
          created_at: string
          disponivel: boolean
          id: string
          nome: string
          ordem: number
          produto_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          disponivel?: boolean
          id?: string
          nome: string
          ordem?: number
          produto_id: string
        }
        Update: {
          created_at?: string
          disponivel?: boolean
          id?: string
          nome?: string
          ordem?: number
          produto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sabores_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          endereco_retirada: string
          frete_gratis_acima: number | null
          id: number
          prazo_retirada: string
          retirada_ativa: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          endereco_retirada?: string
          frete_gratis_acima?: number | null
          id?: number
          prazo_retirada?: string
          retirada_ativa?: boolean
          updated_at?: string
        }
        Update: {
          endereco_retirada?: string
          frete_gratis_acima?: number | null
          id?: number
          prazo_retirada?: string
          retirada_ativa?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_payment_status: {
        Args: {
          _asaas_status: string
          _event: string
          _event_id: string
          _new_status: string
          _order_id: string
          _payment_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
