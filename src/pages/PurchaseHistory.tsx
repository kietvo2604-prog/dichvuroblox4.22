import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { robuxOrders, type RobuxOrder } from "@/lib/robux-orders";
import { Loader2, AlertCircle, Search, ClipboardList, Gamepad2, Swords, Coins } from "lucide-react";

type OrderType = "account" | "boost" | "robux";
type NormalizedStatus = "pending" | "processing" | "completed" | "cancelled";

type UnifiedOrder = {
  uid: string;
  orderType: OrderType;
  detailPath: string | null;
  detailLabel: string;
  productName: string;
  subLabel: string;
  adminNote: string | null;
  price: number;
  status: NormalizedStatus;
  statusText: string;
  orderCode: string;
  createdAt: string;
};

type RawOrder = {
  id: string;
  order_code: string | null;
  product_name: string;
  product_category: string | null;
  price: number;
  status: string;
  admin_note?: string | null;
  created_at: string;
};

type BoostOrderRow = {
  id: string;
  user_id: string;
  product_name: string;
  price: number;
  account_username: string;
  customer_note: string | null;
  admin_note: string | null;
  status: string;
  refunded: boolean;
  order_code: string | null;
  created_at: string;
};

const formatVND = (n: number) => n.toLocaleString("vi-VN") + "đ";

const formatDateTime = (dateStr: string) => {
  const d = new Date(dateStr);
  const pad = (num: number) => String(num).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

const normalizeStatus = (status: string): { bucket: NormalizedStatus; label: string } => {
  if (status === "completed" || status === "approved") {
    return { bucket: "completed", label: "Hoàn thành" };
  }
  if (status === "cancelled_refunded") {
    return { bucket: "cancelled", label: "Đã huỷ + hoàn tiền" };
  }
  if (status === "cancelled" || status === "rejected") {
    return { bucket: "cancelled", label: "Đã hủy" };
  }
  if (status === "processing") {
    return { bucket: "processing", label: "Đang xử lý" };
  }
  return { bucket: "pending", label: "Chờ xử lý" };
};

const PurchaseHistory = () => {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<UnifiedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeTab, setTypeTab] = useState<OrderType>("account");
  const [statusTab, setStatusTab] = useState<"all" | NormalizedStatus>("all");

  const fetchAllOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const [ordersRes, boostRes, robuxRes] = await Promise.all([
      supabase
        .from("orders")
        .select("id, order_code, product_name, product_category, price, status, admin_note, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("boost_orders" as any)
        .select("id, user_id, product_name, price, account_username, customer_note, admin_note, status, refunded, order_code, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      robuxOrders()
        .select("id, roblox_username, robux_amount, rate_per_robux, total_price, buyer_user_id, status, created_at, reviewed_at, reviewed_by")
        .eq("buyer_user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

    const rawOrders = (ordersRes.data as RawOrder[]) || [];
    const rawBoosts = (boostRes.data as any as BoostOrderRow[]) || [];
    const rawRobux = (robuxRes.data as RobuxOrder[]) || [];

    const accountItems: UnifiedOrder[] = rawOrders.map((o) => {
      const st = normalizeStatus(o.status);
      return {
        uid: `acc-${o.id}`,
        orderType: "account",
        detailPath: `/don-hang/${o.id}`,
        detailLabel: "Xem chi tiết",
        productName: o.product_name,
        subLabel: o.product_category || "Tài khoản game",
        adminNote: o.admin_note || null,
        price: o.price,
        status: st.bucket,
        statusText: st.label,
        orderCode: o.order_code || "—",
        createdAt: o.created_at,
      };
    });

    const boostItems: UnifiedOrder[] = rawBoosts.map((b) => {
      const st = normalizeStatus(b.status);
      const infoParts: string[] = [];
      if (b.account_username) infoParts.push(`TK: ${b.account_username}`);
      if (b.customer_note) infoParts.push(`Lời nhắn: ${b.customer_note}`);
      return {
        uid: `boost-${b.id}`,
        orderType: "boost",
        detailPath: "/lich-su-cay-thue",
        detailLabel: "Lịch sử cày thuê",
        productName: b.product_name,
        subLabel: infoParts.join(" · ") || "Dịch vụ cày thuê",
        adminNote: b.admin_note,
        price: b.price,
        status: st.bucket,
        statusText: st.label,
        orderCode: b.order_code || `CT-${b.id.slice(0, 8).toUpperCase()}`,
        createdAt: b.created_at,
      };
    });

    const robuxItems: UnifiedOrder[] = rawRobux.map((r) => {
      const st = normalizeStatus(r.status);
      const statusLabel = r.status === "rejected" ? "Đã hủy (hoàn tiền)" : st.label;
      return {
        uid: `robux-${r.id}`,
        orderType: "robux",
        detailPath: "/robux-auto",
        detailLabel: "Trang Robux",
        productName: `${r.robux_amount.toLocaleString("vi-VN")} R$ — ${r.roblox_username}`,
        subLabel: `Tỉ giá ${r.rate_per_robux.toLocaleString("vi-VN")}đ/R$`,
        adminNote: null,
        price: r.total_price,
        status: st.bucket,
        statusText: statusLabel,
        orderCode: `RB-${r.id.slice(0, 8).toUpperCase()}`,
        createdAt: r.created_at,
      };
    });

    const combined = [...accountItems, ...boostItems, ...robuxItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    setItems(combined);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void fetchAllOrders();
  }, [fetchAllOrders]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#00a2e8]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar /><Header />
        <main className="container mx-auto px-4 py-16 text-center">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">Vui lòng đăng nhập để xem lịch sử mua hàng.</p>
          <a href="/dang-nhap" className="inline-block px-6 py-3 bg-[#00a2e8] text-white font-semibold rounded-lg text-sm hover:bg-[#008cc8] transition-colors">
            Đăng nhập
          </a>
        </main>
        <Footer />
      </div>
    );
  }

  const byType = items.filter((item) => item.orderType === typeTab);
  const countByType = (t: OrderType) => items.filter((item) => item.orderType === t).length;
  const countByStatus = (status: NormalizedStatus) => byType.filter((item) => item.status === status).length;

  let filtered = byType;
  if (statusTab !== "all") {
    filtered = filtered.filter((item) => item.status === statusTab);
  }
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.orderCode.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q) ||
        item.subLabel.toLowerCase().includes(q) ||
        (item.adminNote && item.adminNote.toLowerCase().includes(q))
    );
  }

  const typeTabs: { id: OrderType; label: string; icon: typeof Gamepad2; count: number }[] = [
    { id: "account", label: "Đơn tài khoản", icon: Gamepad2, count: countByType("account") },
    { id: "boost", label: "Đơn cày thuê", icon: Swords, count: countByType("boost") },
    { id: "robux", label: "Đơn Robux", icon: Coins, count: countByType("robux") },
  ];

  return (
    <div className="min-h-screen bg-[#f4f6f9]">
      <TopBar />
      <Header />

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">

          {/* Header */}
          <div className="p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#00a2e8] text-white rounded-lg">
                <ClipboardList className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-800 uppercase tracking-wide">Đơn hàng của tôi</h1>
                <p className="text-xs text-gray-500 mt-0.5">Tổng cộng {items.length} đơn hàng</p>
              </div>
            </div>

            {/* Ô tìm kiếm */}
            <div className="flex items-center w-full md:w-auto">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã đơn hàng, tên sản phẩm..."
                className="bg-gray-50 border border-gray-300 rounded-l-lg px-4 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-[#00a2e8] focus:bg-white w-full md:w-64 transition-all"
              />
              <button
                type="button"
                onClick={() => void fetchAllOrders()}
                className="bg-[#00a2e8] text-white px-5 py-2 rounded-r-lg text-sm font-semibold hover:bg-[#008cc8] transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Search className="w-4 h-4" /> Tìm kiếm
              </button>
            </div>
          </div>

          {/* 3 Loại đơn: Đơn tài khoản | Đơn cày thuê | Đơn Robux */}
          <div className="px-5 pt-4 pb-3 bg-white border-b border-gray-100 flex flex-wrap gap-2">
            {typeTabs.map((t) => {
              const Icon = t.icon;
              const active = typeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTypeTab(t.id);
                    setStatusTab("all");
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border ${
                    active
                      ? "bg-[#00a2e8] text-white border-[#00a2e8] shadow-sm"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] ${
                      active ? "bg-white/20 text-white" : "bg-white text-gray-600 border border-gray-200"
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Hàng Tabs Trạng thái theo loại đơn đang chọn */}
          <div className="px-5 py-3 bg-gray-50/60 border-b border-gray-100 flex flex-wrap gap-2">
            {[
              { id: "all" as const, label: "Tất cả", count: byType.length },
              { id: "pending" as const, label: "Chờ xử lý", count: countByStatus("pending") },
              { id: "processing" as const, label: "Đang xử lý", count: countByStatus("processing") },
              { id: "completed" as const, label: "Hoàn thành", count: countByStatus("completed") },
              { id: "cancelled" as const, label: "Đã hủy", count: countByStatus("cancelled") },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 border ${
                  statusTab === tab.id
                    ? "bg-slate-800 text-white border-slate-800 shadow-sm"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                }`}
              >
                {tab.label}
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    statusTab === tab.id ? "bg-white/20 text-white" : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Bảng danh sách đơn hàng */}
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-[#00a2e8]" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#00a2e8] text-white text-xs font-bold uppercase tracking-wider">
                    <th className="text-center px-4 py-3.5 border-r border-[#008cc8] w-28">Chi tiết</th>
                    <th className="text-left px-5 py-3.5 border-r border-[#008cc8]">Sản phẩm</th>
                    <th className="text-left px-5 py-3.5 border-r border-[#008cc8] w-32">Giá</th>
                    <th className="text-left px-5 py-3.5 border-r border-[#008cc8] w-36">Trạng thái</th>
                    <th className="text-left px-5 py-3.5 border-r border-[#008cc8] w-44">Mã đơn hàng</th>
                    <th className="text-left px-5 py-3.5 w-48">Thời gian mua</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-gray-400 bg-white">
                        Không tìm thấy lịch sử đơn hàng nào.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((item) => (
                      <tr key={item.uid} className="hover:bg-gray-50/80 transition-colors bg-white">
                        <td className="px-4 py-4 text-center border-r border-gray-100">
                          {item.detailPath ? (
                            <Link
                              to={item.detailPath}
                              className="text-[#00a2e8] hover:text-[#008cc8] hover:underline font-bold text-xs"
                            >
                              {item.detailLabel}
                            </Link>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>

                        <td className="px-5 py-4 border-r border-gray-100 text-gray-800 font-medium">
                          <div className="flex justify-between items-start gap-2">
                            <div className="min-w-0">
                              <div className="truncate max-w-[340px]" title={item.productName}>
                                {item.productName}
                              </div>
                              <div className="text-[11px] text-gray-400 truncate max-w-[340px]" title={item.subLabel}>
                                {item.subLabel}
                              </div>
                              {item.adminNote && (
                                <div className="mt-1 text-[11px] text-amber-600 font-semibold whitespace-pre-line">
                                  {item.adminNote}
                                </div>
                              )}
                            </div>
                            <span className="text-xs text-[#00a2e8] font-bold bg-[#e6f6fd] px-2 py-0.5 rounded border border-[#bce4f7] shrink-0">
                              x1
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4 border-r border-gray-100 font-bold text-gray-900">
                          {formatVND(item.price)}
                        </td>

                        <td className="px-5 py-4 border-r border-gray-100">
                          {item.status === "completed" && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 font-bold">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> {item.statusText}
                            </span>
                          )}
                          {item.status === "pending" && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-amber-500 font-bold">
                              <span className="w-2 h-2 rounded-full bg-amber-500"></span> {item.statusText}
                            </span>
                          )}
                          {item.status === "processing" && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-blue-500 font-bold">
                              <span className="w-2 h-2 rounded-full bg-blue-500"></span> {item.statusText}
                            </span>
                          )}
                          {item.status === "cancelled" && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-red-500 font-bold">
                              <span className="w-2 h-2 rounded-full bg-red-500"></span> {item.statusText}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 border-r border-gray-100 font-mono text-xs text-gray-600 font-semibold">
                          {item.orderCode}
                        </td>

                        <td className="px-5 py-4 text-xs text-gray-500 font-medium">
                          {formatDateTime(item.createdAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

        </div>
      </main>

      <Footer />
    </div>
  );
};

export default PurchaseHistory;
