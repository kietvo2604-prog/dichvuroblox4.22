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
  productName: string;
  subLabel: string;
  price: number;
  status: NormalizedStatus;
  rawStatusLabel: string;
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
  created_at: string;
};

const formatVND = (n: number) => n.toLocaleString("vi-VN") + "đ";

const formatDateTime = (dateStr: string) => {
  const d = new Date(dateStr);
  const pad = (num: number) => String(num).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

const isBoostOrder = (order: RawOrder): boolean => {
  const category = (order.product_category || "").toLowerCase();
  const name = (order.product_name || "").toLowerCase();
  return (
    category.includes("cay") ||
    category.includes("cày") ||
    category.includes("boost") ||
    name.startsWith("cày ") ||
    name.includes("cày thuê") ||
    name.includes("cày fragment")
  );
};

const normalizeOrderStatus = (status: string): NormalizedStatus => {
  if (status === "completed" || status === "approved") return "completed";
  if (status === "cancelled" || status === "rejected") return "cancelled";
  if (status === "processing") return "processing";
  return "pending";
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

    const [ordersRes, robuxRes] = await Promise.all([
      supabase
        .from("orders")
        .select("id, order_code, product_name, product_category, price, status, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      robuxOrders()
        .select("id, roblox_username, robux_amount, rate_per_robux, total_price, buyer_user_id, status, created_at, reviewed_at, reviewed_by")
        .eq("buyer_user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

    const rawOrders = (ordersRes.data as RawOrder[]) || [];
    const rawRobux = (robuxRes.data as RobuxOrder[]) || [];

    const mappedOrders: UnifiedOrder[] = rawOrders.map((o) => {
      const orderType: OrderType = isBoostOrder(o) ? "boost" : "account";
      return {
        uid: `order-${o.id}`,
        orderType,
        detailPath: `/don-hang/${o.id}`,
        productName: o.product_name,
        subLabel: o.product_category || (orderType === "boost" ? "Cày thuê" : "Tài khoản game"),
        price: o.price,
        status: normalizeOrderStatus(o.status),
        rawStatusLabel: o.status,
        orderCode: o.order_code || "—",
        createdAt: o.created_at,
      };
    });

    const mappedRobux: UnifiedOrder[] = rawRobux.map((r) => ({
      uid: `robux-${r.id}`,
      orderType: "robux",
      detailPath: "/robux-auto",
      productName: `${r.robux_amount.toLocaleString("vi-VN")} R$ — ${r.roblox_username}`,
      subLabel: `Tỉ giá ${r.rate_per_robux.toLocaleString("vi-VN")}đ/R$`,
      price: r.total_price,
      status: normalizeOrderStatus(r.status),
      rawStatusLabel: r.status,
      orderCode: `RB-${r.id.slice(0, 8).toUpperCase()}`,
      createdAt: r.created_at,
    }));

    const combined = [...mappedOrders, ...mappedRobux].sort(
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
        item.productName.toLowerCase().includes(q)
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

          {/* 3 Loại đơn chính: Đơn tài khoản | Đơn cày thuê | Đơn Robux */}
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
                              {item.orderType === "robux" ? "Trang Robux" : "Xem chi tiết"}
                            </Link>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>

                        <td className="px-5 py-4 border-r border-gray-100 text-gray-800 font-medium">
                          <div className="flex justify-between items-center gap-2">
                            <div className="min-w-0">
                              <div className="truncate max-w-[320px]" title={item.productName}>
                                {item.productName}
                              </div>
                              <div className="text-[11px] text-gray-400">{item.subLabel}</div>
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
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Hoàn thành
                            </span>
                          )}
                          {item.status === "pending" && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-amber-500 font-bold">
                              <span className="w-2 h-2 rounded-full bg-amber-500"></span> Chờ xử lý
                            </span>
                          )}
                          {item.status === "processing" && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-blue-500 font-bold">
                              <span className="w-2 h-2 rounded-full bg-blue-500"></span> Đang xử lý
                            </span>
                          )}
                          {item.status === "cancelled" && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-red-500 font-bold">
                              <span className="w-2 h-2 rounded-full bg-red-500"></span> Đã hủy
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
