import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Coins } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { pendingRobuxOrderCount } from "@/lib/robux-orders";
import kietzImg from "@/assets/kietz-badge.png";

const KietzBadge = () => {
  const { user } = useAuth();
  const { data: isAdmin } = useQuery({
    queryKey: ["kietz-badge-admin", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      if (!user) return false;
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });
  const { data: pendingCount } = useQuery({
    queryKey: ["pending-robux-order-count", user?.id],
    enabled: Boolean(user?.id && isAdmin),
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await pendingRobuxOrderCount();
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col items-end gap-2">
      {isAdmin && (
        <a
          href="/admin?tab=robux_orders"
          aria-label={`Có ${pendingCount ?? "chưa tải"} đơn Robux chưa được cày. Mở quản trị đơn Robux.`}
          className="flex items-center gap-2 rounded-xl border border-primary/40 bg-card px-3 py-2 text-xs font-bold text-foreground shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-[0_0_18px_hsl(var(--primary)/0.35)]"
          title="Xem đơn Robux chưa được cày"
        >
          <ClipboardList aria-hidden="true" className="h-4 w-4 text-primary" />
          <span>Đơn Robux chưa cày</span>
          <span className="min-w-6 rounded-full bg-primary px-1.5 py-0.5 text-center font-mono text-[11px] text-primary-foreground">
            {pendingCount?.toLocaleString("vi-VN") ?? "—"}
          </span>
        </a>
      )}
      <a
        href="/robux-auto"
        className="flex items-center gap-2 rounded-full border border-primary/50 bg-card px-4 py-2 text-xs font-bold text-primary shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-[0_0_18px_hsl(var(--primary)/0.35)]"
        title="Mua Robux tự động"
      >
        <Coins aria-hidden="true" className="h-4 w-4" />
        ROBUX auto
      </a>
      <a
        href="https://zalo.me/0987672604"
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-center gap-2 rounded-full border border-primary/40 bg-card py-1.5 pl-1.5 pr-3 shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-[0_0_20px_hsl(var(--primary)/0.5)]"
        title="Kietz Depzai"
      >
        <img
          src={kietzImg}
          alt="Kietz Depzai"
          className="h-7 w-7 rounded-full border border-primary/50 object-cover"
        />
        <span className="text-xs font-display font-bold text-primary group-hover:neon-text">
          Kietz Depzai
        </span>
      </a>
    </div>
  );
};

export default KietzBadge;
