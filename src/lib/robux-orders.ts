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
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & { robux_orders: RobuxOrderTable };
  };
};

const typedSupabase = supabase as unknown as SupabaseClient<RobuxOrdersDatabase>;

export const robuxOrders = () => typedSupabase.from("robux_orders");

export const DEFAULT_ROBUX_RATE = 145;

export async function getRobuxRate(): Promise<number> {
  const { data } = await supabase
    .from("shop_settings")
    .select("value")
    .eq("key", "robux_rate")
    .maybeSingle();

  const parsed = Number(data?.value);
  if (Number.isInteger(parsed) && parsed > 0 && parsed <= 100000) {
    return parsed;
  }
  return DEFAULT_ROBUX_RATE;
}

export async function setRobuxRate(rate: number): Promise<{ error: string | null }> {
  if (!Number.isInteger(rate) || rate <= 0 || rate > 100000) {
    return { error: "Tỉ giá phải là số nguyên từ 1 đến 100.000đ / R$." };
  }

  const { error } = await supabase
    .from("shop_settings")
    .upsert(
      {
        key: "robux_rate",
        value: String(rate),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

  return { error: error?.message ?? null };
}

export async function createRobuxOrderWithBalance(
  robloxUsername: string,
  robuxAmount: number
): Promise<{ success: boolean; error?: string; order?: RobuxOrder }> {
  const { data, error } = await supabase.rpc("create_robux_order", {
    p_roblox_username: robloxUsername,
    p_robux_amount: robuxAmount,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  const payload = data as { success?: boolean; error?: string; order?: RobuxOrder } | null;
  if (!payload?.success) {
    return { success: false, error: payload?.error || "Không thể tạo đơn Robux." };
  }

  return { success: true, order: payload.order };
}

export async function reviewRobuxOrderWithRefund(
  orderId: string,
  status: "approved" | "rejected"
): Promise<{ success: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("review_robux_order", {
    p_order_id: orderId,
    p_status: status,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  const payload = data as { success?: boolean; error?: string } | null;
  if (!payload?.success) {
    return { success: false, error: payload?.error || "Không thể xử lý đơn Robux." };
  }

  return { success: true };
}
