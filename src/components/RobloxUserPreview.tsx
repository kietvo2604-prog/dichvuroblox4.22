import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, UserCheck, AlertCircle } from "lucide-react";

export type RobloxProfileInfo = {
  found: boolean;
  userId?: number;
  username?: string;
  displayName?: string;
  avatarUrl?: string | null;
  error?: string;
};

type Props = {
  username?: string;
  userId?: number | string | null;
  triggerKey?: number;
  onResolved?: (info: RobloxProfileInfo | null) => void;
};

export const RobloxUserPreview = ({ username, userId, triggerKey = 0, onResolved }: Props) => {
  const [info, setInfo] = useState<RobloxProfileInfo | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const cleanName = (username || "").trim();
    const numericId = userId ? Number(userId) : NaN;

    if (!cleanName && (!numericId || Number.isNaN(numericId))) {
      setInfo(null);
      onResolved?.(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      const { data, error } = await supabase.functions.invoke("roblox-user-lookup", {
        body: !Number.isNaN(numericId) && numericId > 0
          ? { userId: numericId }
          : { username: cleanName },
      });

      if (cancelled) return;
      setLoading(false);

      if (error || !data) {
        const errObj: RobloxProfileInfo = {
          found: false,
          error: "Không thể tra cứu tài khoản Roblox",
        };
        setInfo(errObj);
        onResolved?.(errObj);
        return;
      }

      setInfo(data as RobloxProfileInfo);
      onResolved?.(data as RobloxProfileInfo);
    }, triggerKey > 0 ? 0 : 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, userId, triggerKey]);

  if (loading) {
    return (
      <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
        <span>Đang tải thông tin & avatar Roblox...</span>
      </div>
    );
  }

  if (!info) return null;

  if (!info.found) {
    return (
      <div className="mt-2 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{info.error || "Không tìm thấy tài khoản Roblox này."}</span>
      </div>
    );
  }

  return (
    <div className="mt-2 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-2.5">
      <img
        src={info.avatarUrl || ""}
        alt={info.displayName || info.username || "Roblox Avatar"}
        className="h-12 w-12 rounded-full border border-border bg-card object-cover shrink-0"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-bold text-foreground">
            {info.displayName}
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            <UserCheck className="h-3 w-3" /> Hợp lệ
          </span>
        </div>
        <p className="truncate text-xs text-muted-foreground">
          @{info.username} · ID: <span className="font-mono font-semibold text-foreground">{info.userId}</span>
        </p>
      </div>
    </div>
  );
};

export default RobloxUserPreview;
