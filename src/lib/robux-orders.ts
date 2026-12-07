import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type RobuxOrderStatus = "pending" | "approved" | "rejected";

export type RobuxOrder = {
  id: string;
  roblox_username: string;
  robux_amount: number;
  rate_per_robux: number;
  total_price: number;
  buyer_user_id: string | null;
  status: RobuxOrderStatus;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
};

type RobuxOrderTable = {
  Row: RobuxOrder;
  Insert: {
    id?: string;
    roblox_username: string;
    robux_amount: number;
    rate_per_robux?: number;
    buyer_user_id?: string | null;
    status?: RobuxOrderStatus;
    created_at?: string;
    reviewed_at?: string | null;
    reviewed_by?: string | null;
  };
  Update: Partial<Pick<RobuxOrder, "status" | "reviewed_at" | "reviewed_by">>;
  Relationships: [];
};

type RobuxOrdersDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables" | "Functions"> & {
    Tables: Database["public"]["Tables"] & { robux_orders: RobuxOrderTable };
    Functions: Database["public"]["Functions"] & {
      get_pending_robux_order_count: { Args: never; Returns: number };
    };
  };
};

const typedSupabase = supabase as unknown as SupabaseClient<RobuxOrdersDatabase>;

export const robuxOrders = () => typedSupabase.from("robux_orders");
export const pendingRobuxOrderCount = () => typedSupabase.rpc("get_pending_robux_order_count");
