import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { robuxOrders, type RobuxOrder, type RobuxOrderStatus } from "@/lib/robux-orders";
import { CheckCircle, Clock, Loader2, RefreshCw, XCircle } from "lucide-react";

type Filter = RobuxOrderStatus | "all";
const filters: Filter[] = ["pending", "approved", "rejected", "all"];
const formatVND = (amount: number) => `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
const formatRobux = (amount: number) => `${new Intl.NumberFormat("vi-VN").format(amount)} R$`;

const AdminRobuxOrders = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [orders, setOrders] = useState<RobuxOrder[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    const query = robuxOrders()
      .select("id, roblox_username, robux_amount, rate_per_robux, total_price, buyer_user_id, status, created_at, reviewed_at, reviewed_by")
      .order("created_at", { ascending: false });
    const { data, error } = filter === "all" ? await query : await query.eq("status", filter);

    if (error) {
      toast({ title: "Không thể tải đơn Robux", description: error.message, variant: "destructive" });
      setOrders([]);
    } else {
      setOrders(data ?? []);
    }
    setLoading(false);
  }, [filter, toast]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const handleReview = async (order: RobuxOrder, status: "approved" | "rejected") => {
    if (!user) return;
    const actionLabel = status === "approved" ? "duyệt" : "từ chối";
    if (!window.confirm(`Bạn muốn ${actionLabel} đơn ${formatRobux(order.robux_amount)} của ${order.roblox_username}?`)) return;

    setActionLoading(order.id);
    const { data, error } = await robuxOrders()
      .update({ status, reviewed_at: new Date().toISOString(), reviewed_by: user.id })
      .eq("id", order.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    setActionLoading(null);

    if (error) {
      toast({ title: "Không thể cập nhật đơn", description: error.message, variant: "destructive" });
      return;
    }
    if (!data) {
      toast({ title: "Đơn đã được xử lý", description: "Tải lại danh sách để xem trạng thái mới." });
      await fetchOrders();
      return;
    }

    toast({ title: status === "approved" ? "Đã duyệt đơn Robux" : "Đã từ chối đơn Robux" });
    await fetchOrders();
  };

  const statusLabel = (status: RobuxOrder["status"]) => {
    if (status === "approved") return <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-1 text-xs font-semibold text-primary"><CheckCircle aria-hidden="true" className="h-3.5 w-3.5" />Đã duyệt</span>;
    if (status === "rejected") return <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2 py-1 text-xs font-semibold text-destructive"><XCircle aria-hidden="true" className="h-3.5 w-3.5" />Từ chối</span>;
    return <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground"><Clock aria-hidden="true" className="h-3.5 w-3.5" />Chờ duyệt</span>;
  };

  return (
    <section className="space-y-6" aria-labelledby="robux-orders-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="robux-orders-title" className="font-display text-2xl font-bold text-primary">ĐƠN MUA ROBUX</h1>
          <p className="mt-1 text-sm text-muted-foreground">Xem yêu cầu đã lưu và duyệt từng đơn một lần.</p>
        </div>
        <button
          type="button"
          onClick={() => void fetchOrders()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc đơn Robux">
        {filters.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${filter === value ? "gradient-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-border"}`}
          >
            {value === "all" ? "Tất cả" : value === "pending" ? "Chờ duyệt" : value === "approved" ? "Đã duyệt" : "Từ chối"}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-left">
                <th scope="col" className="px-4 py-3 font-semibold text-foreground">Tài khoản Roblox</th>
                <th scope="col" className="px-4 py-3 font-semibold text-foreground">Số Robux</th>
                <th scope="col" className="px-4 py-3 font-semibold text-foreground">Tổng tiền</th>
                <th scope="col" className="px-4 py-3 font-semibold text-foreground">Trạng thái</th>
                <th scope="col" className="px-4 py-3 font-semibold text-foreground">Ngày tạo</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-foreground">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="py-10 text-center text-muted-foreground"><Loader2 aria-hidden="true" className="mr-2 inline h-4 w-4 animate-spin" />Đang tải đơn...</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan={6} className="py-10 text-center text-muted-foreground">Không có đơn Robux trong mục này.</td></tr>
              ) : orders.map((order) => (
                <tr key={order.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3 font-mono font-semibold text-foreground">{order.roblox_username}</td>
                  <td className="px-4 py-3 font-mono text-foreground">{formatRobux(order.robux_amount)}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-primary">{formatVND(order.total_price)}</td>
                  <td className="px-4 py-3">{statusLabel(order.status)}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString("vi-VN")}</td>
                  <td className="px-4 py-3 text-right">
                    {order.status === "pending" ? (
                      <div className="inline-flex items-center gap-2">
                        <button type="button" onClick={() => void handleReview(order, "approved")} disabled={actionLoading === order.id} className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
                          {actionLoading === order.id ? <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle aria-hidden="true" className="h-3.5 w-3.5" />}
                          Duyệt
                        </button>
                        <button type="button" onClick={() => void handleReview(order, "rejected")} disabled={actionLoading === order.id} className="inline-flex items-center gap-1 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50">
                          <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
                          Từ chối
                        </button>
                      </div>
                    ) : <span className="text-xs text-muted-foreground">Đã xử lý{order.reviewed_at ? ` · ${new Date(order.reviewed_at).toLocaleString("vi-VN")}` : ""}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

export default AdminRobuxOrders;
