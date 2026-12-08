import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Search, ShoppingBag, Clock, Eye, X, Save, Pencil, CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";

type Order = {
  id: string;
  order_code: string | null;
  user_id: string;
  product_name: string;
  product_category: string;
  price: number;
  status: string;
  account_info: string | null;
  admin_note?: string | null;
  created_at: string;
};

const formatVND = (n: number) => n.toLocaleString("vi-VN") + "đ";

const AdminOrders = () => {
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "completed" | "cancelled">("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [editingAccInfo, setEditingAccInfo] = useState(false);
  const [accInfoDraft, setAccInfoDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchOrders = async () => {
    setLoading(true);
    const { data } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    setOrders((data as any[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchOrders(); }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toUpperCase();
      return (
        (o.order_code || "").toUpperCase().includes(q) ||
        o.product_name.toUpperCase().includes(q) ||
        o.user_id.toUpperCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const handleSaveAccInfo = async (markCompleted = false) => {
    if (!selectedOrder) return;
    setSaving(true);
    const nextStatus = markCompleted ? "completed" : selectedOrder.status;
    const { error } = await supabase
      .from("orders")
      .update({ account_info: accInfoDraft, status: nextStatus } as any)
      .eq("id", selectedOrder.id);
    setSaving(false);
    if (error) {
      toast({ title: "Lỗi", description: "Không thể cập nhật.", variant: "destructive" });
    } else {
      toast({ title: markCompleted ? "✅ Đã lưu tài khoản & duyệt hoàn thành đơn!" : "✅ Đã cập nhật thông tin tài khoản!" });
      setEditingAccInfo(false);
      setSelectedOrder({ ...selectedOrder, account_info: accInfoDraft, status: nextStatus });
      fetchOrders();
    }
  };

  const handleUpdateStatus = async (order: Order, nextStatus: "completed" | "pending" | "cancelled") => {
    setSaving(true);
    const { error } = await supabase
      .from("orders")
      .update({ status: nextStatus } as any)
      .eq("id", order.id);
    setSaving(false);
    if (error) {
      toast({ title: "Lỗi", description: "Không thể đổi trạng thái đơn.", variant: "destructive" });
      return;
    }
    toast({
      title:
        nextStatus === "completed"
          ? "✅ Đã duyệt đơn sang Hoàn thành"
          : nextStatus === "pending"
          ? "⏳ Đã chuyển đơn về Chờ xử lý"
          : "❌ Đã chuyển đơn sang Đã hủy",
    });
    if (selectedOrder?.id === order.id) {
      setSelectedOrder({ ...selectedOrder, status: nextStatus });
    }
    fetchOrders();
  };

  const getQuantity = (order: Order) => {
    if (!order.account_info) return 1;
    const lines = order.account_info.split("\n").filter((l) => l.trim());
    return lines.length || 1;
  };

  const renderStatusBadge = (status: string) => {
    if (status === "completed") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-500">
          <CheckCircle className="h-3 w-3" /> Hoàn thành
        </span>
      );
    }
    if (status === "cancelled") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
          <XCircle className="h-3 w-3" /> Đã hủy
        </span>
      );
    }
    if (status === "processing") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-blue-500">
          <Clock className="h-3 w-3" /> Đang xử lý
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-500">
        <Clock className="h-3 w-3" /> Chờ xử lý
      </span>
    );
  };

  const pendingCount = orders.filter((o) => o.status === "pending").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary neon-text">QUẢN LÝ ĐƠN HÀNG</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Mặc định đơn tài khoản có sẵn là Hoàn thành; đơn tài khoản chưa có sẵn sẽ ở Chờ xử lý cho đến khi bạn duyệt.
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã đơn VAK, tên sản phẩm..."
            className="bg-muted border border-border rounded-lg py-2.5 pl-10 pr-4 text-foreground text-sm focus:outline-none focus:border-primary focus:neon-border transition-all w-72"
          />
        </div>
      </div>

      {/* Bộ lọc trạng thái */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "all" as const, label: `Tất cả (${orders.length})` },
          { id: "pending" as const, label: `Chờ xử lý (${pendingCount})` },
          { id: "completed" as const, label: "Hoàn thành" },
          { id: "cancelled" as const, label: "Đã hủy" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              statusFilter === tab.id
                ? "gradient-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-border"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden neon-card">
        <ScrollArea className="h-[600px]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-card">
              <tr className="border-b border-border bg-muted/50">
                <th className="text-left px-4 py-3 font-semibold text-foreground">Mã đơn</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">Sản phẩm</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">SL</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">Tổng giá</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">Trạng thái</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">Thời gian</th>
                <th className="text-right px-4 py-3 font-semibold text-foreground">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">Đang tải...</td></tr>
              ) : filteredOrders.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">
                  {search ? "Không tìm thấy đơn hàng" : "Chưa có đơn hàng"}
                </td></tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-primary text-xs">{order.order_code || order.id.slice(0, 8)}</span>
                    </td>
                    <td className="px-4 py-3 text-foreground font-medium max-w-[200px] truncate">{order.product_name}</td>
                    <td className="px-4 py-3 text-foreground font-bold">{getQuantity(order)}</td>
                    <td className="px-4 py-3 text-destructive font-mono font-bold">{formatVND(order.price)}</td>
                    <td className="px-4 py-3">{renderStatusBadge(order.status)}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(order.created_at).toLocaleString("vi-VN")}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {order.status === "pending" && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateStatus(order, "completed")}
                            disabled={saving}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                            title="Duyệt hoàn thành đơn"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Duyệt
                          </button>
                        )}
                        <button
                          onClick={() => { setSelectedOrder(order); setEditingAccInfo(false); }}
                          className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                          title="Xem chi tiết"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </ScrollArea>
      </div>

      {/* Order detail modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedOrder(null)}>
          <div className="bg-card border border-border rounded-xl p-6 max-w-lg w-full neon-card animate-slide-up space-y-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-primary" />
                <h2 className="font-bold text-foreground">Chi tiết đơn hàng</h2>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="p-1 rounded hover:bg-muted transition-colors">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Mã đơn</span>
                <span className="font-mono font-bold text-primary">{selectedOrder.order_code}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Trạng thái</span>
                <span>{renderStatusBadge(selectedOrder.status)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Sản phẩm</span>
                <span className="font-medium text-foreground">{selectedOrder.product_name}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Số lượng</span>
                <span className="font-bold text-foreground">{getQuantity(selectedOrder)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Tổng giá</span>
                <span className="font-bold text-destructive">{formatVND(selectedOrder.price)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">User ID</span>
                <span className="font-mono text-xs text-muted-foreground">{selectedOrder.user_id.slice(0, 12)}...</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Thời gian</span>
                <span className="text-xs text-muted-foreground">{new Date(selectedOrder.created_at).toLocaleString("vi-VN")}</span>
              </div>
            </div>

            {selectedOrder.admin_note && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-foreground">
                <span className="font-semibold text-amber-500">Ghi chú đơn:</span> {selectedOrder.admin_note}
              </div>
            )}

            {/* Account infos */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground font-semibold">Thông tin tài khoản:</p>
                {!editingAccInfo && (
                  <button onClick={() => { setEditingAccInfo(true); setAccInfoDraft(selectedOrder.account_info || ""); }}
                    className="flex items-center gap-1 text-xs text-primary hover:underline">
                    <Pencil className="w-3 h-3" /> {selectedOrder.account_info ? "Sửa" : "Nhập tài khoản giao khách"}
                  </button>
                )}
              </div>

              {editingAccInfo ? (
                <div className="space-y-2">
                  <textarea
                    value={accInfoDraft}
                    onChange={(e) => setAccInfoDraft(e.target.value)}
                    rows={6}
                    placeholder={"tk1:mk1\ntk2:mk2\n..."}
                    className="w-full bg-muted border border-border rounded-lg py-2 px-3 text-sm font-mono text-foreground focus:outline-none focus:border-primary transition-all resize-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => void handleSaveAccInfo(false)} disabled={saving}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-muted text-foreground rounded-lg text-xs font-semibold hover:bg-border disabled:opacity-50">
                      <Save className="w-3 h-3" /> {saving ? "Đang lưu..." : "Chỉ lưu"}
                    </button>
                    {selectedOrder.status !== "completed" && (
                      <button onClick={() => void handleSaveAccInfo(true)} disabled={saving}
                        className="flex items-center gap-1.5 px-3 py-1.5 gradient-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-50">
                        <CheckCircle className="w-3 h-3" /> {saving ? "Đang lưu..." : "Lưu & Duyệt hoàn thành"}
                      </button>
                    )}
                    <button onClick={() => setEditingAccInfo(false)}
                      className="px-3 py-1.5 bg-muted text-muted-foreground rounded-lg text-xs font-semibold hover:bg-border transition-colors">
                      Huỷ
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedOrder.account_info ? (
                    selectedOrder.account_info.split("\n").filter((l: string) => l.trim()).map((line: string, idx: number) => (
                      <div key={idx} className="bg-muted border border-border rounded-lg p-3 flex items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground shrink-0">TK {idx + 1}:</span>
                        <pre className="text-sm font-mono text-foreground whitespace-pre-wrap break-all flex-1">{line}</pre>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground italic">Chưa có thông tin.</p>
                  )}
                </div>
              )}
            </div>

            {/* Nút đổi trạng thái nhanh */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
              {selectedOrder.status !== "completed" && (
                <button
                  type="button"
                  onClick={() => void handleUpdateStatus(selectedOrder, "completed")}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg gradient-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  <CheckCircle className="w-3.5 h-3.5" /> Duyệt hoàn thành
                </button>
              )}
              {selectedOrder.status !== "pending" && (
                <button
                  type="button"
                  onClick={() => void handleUpdateStatus(selectedOrder, "pending")}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-500 hover:bg-amber-500/20 disabled:opacity-50"
                >
                  <Clock className="w-3.5 h-3.5" /> Chuyển Chờ xử lý
                </button>
              )}
              {selectedOrder.status !== "cancelled" && (
                <button
                  type="button"
                  onClick={() => void handleUpdateStatus(selectedOrder, "cancelled")}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" /> Hủy đơn
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOrders;
