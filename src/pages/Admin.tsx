import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Users, CreditCard, Package, LayoutDashboard, LogOut, ChevronLeft, Gamepad2, ShoppingBag, FolderOpen, Tag, UserPlus, FileText, Rocket, Server, Coins, Menu, X } from "lucide-react";
import AdminUsers from "@/components/admin/AdminUsers";
import AdminTopups from "@/components/admin/AdminTopups";
import AdminProducts from "@/components/admin/AdminProducts";
import AdminOverview from "@/components/admin/AdminOverview";
import AdminOrders from "@/components/admin/AdminOrders";
import AdminCategories from "@/components/admin/AdminCategories";
import AdminDiscountCodes from "@/components/admin/AdminDiscountCodes";
import AdminCTV from "@/components/admin/AdminCTV";
import AdminShopSettings from "@/components/admin/AdminShopSettings";
import AdminBoostOrders from "@/components/admin/AdminBoostOrders";
import AdminCardApiSettings from "@/components/admin/AdminCardApiSettings";
import AdminRobuxOrders from "@/components/admin/AdminRobuxOrders";

type Tab = "overview" | "users" | "topups" | "products" | "orders" | "categories" | "discounts" | "ctv" | "shop_settings" | "boost_orders" | "card_api" | "robux_orders";

const validTabs: Tab[] = ["overview", "users", "topups", "products", "orders", "categories", "discounts", "ctv", "shop_settings", "boost_orders", "card_api", "robux_orders"];

const Admin = () => {
  const { user, signOut, loading } = useAuth();
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<Tab>(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (requested && validTabs.includes(requested as Tab)) return requested as Tab;
    const saved = localStorage.getItem("admin_tab");
    return saved && validTabs.includes(saved as Tab) ? saved as Tab : "overview";
  });

  useEffect(() => {
    localStorage.setItem("admin_tab", tab);
    if (new URLSearchParams(window.location.search).has("tab")) {
      navigate("/admin", { replace: true });
    }
  }, [tab, navigate]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) { navigate("/dang-nhap"); return; }
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin")
      .then(({ data }) => {
        if (data && data.length > 0) setIsAdmin(true);
        else navigate("/");
        setChecking(false);
      });
  }, [user, loading, navigate]);

  if (loading || checking) {
    return (<div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-primary font-display text-xl animate-pulse-neon">Đang tải...</div>
    </div>);
  }
  if (!isAdmin) return null;

  const tabs = [
    { id: "overview" as Tab, name: "Tổng quan", icon: LayoutDashboard },
    { id: "orders" as Tab, name: "Đơn hàng", icon: ShoppingBag },
    { id: "boost_orders" as Tab, name: "Đơn cày thuê", icon: Rocket },
    { id: "robux_orders" as Tab, name: "Đơn Robux", icon: Coins },
    { id: "users" as Tab, name: "Người dùng", icon: Users },
    { id: "topups" as Tab, name: "Nạp tiền", icon: CreditCard },
    { id: "card_api" as Tab, name: "API gạch thẻ", icon: Server },
    { id: "products" as Tab, name: "Sản phẩm", icon: Package },
    { id: "categories" as Tab, name: "Danh mục", icon: FolderOpen },
    { id: "discounts" as Tab, name: "Mã giảm giá", icon: Tag },
    { id: "ctv" as Tab, name: "Cấp Quyền CTV", icon: UserPlus },
    { id: "shop_settings" as Tab, name: "Mô tả Shop", icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Mobile top bar */}
      <div className="md:hidden bg-card border-b border-border px-3 py-2.5 flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex min-w-0 items-center gap-2">
          <Gamepad2 className="size-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <span className="block font-display text-[11px] font-bold tracking-wider text-muted-foreground">ADMIN</span>
            <span className="block truncate text-sm font-semibold text-foreground">{tabs.find((item) => item.id === tab)?.name}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          aria-label={sidebarOpen ? "Đóng menu quản trị" : "Mở menu quản trị"}
          aria-expanded={sidebarOpen}
          className="shrink-0 rounded-lg border border-border bg-muted p-2 text-foreground"
        >
          {sidebarOpen ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      <aside className={`bg-card border-b border-border md:border-b-0 md:border-r md:flex md:flex-col transition-all duration-300 ${sidebarOpen ? "flex flex-col w-full md:w-64" : "hidden md:flex md:w-16"}`}>
        <div className="hidden md:flex p-4 border-b border-border items-center gap-2">
          <Gamepad2 className="w-7 h-7 text-primary shrink-0" />
          {sidebarOpen && <span className="font-display text-sm font-bold text-primary tracking-wider">ADMIN</span>}
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="ml-auto p-1 rounded hover:bg-muted transition-colors" aria-label={sidebarOpen ? "Thu gọn menu" : "Mở rộng menu"}>
            <ChevronLeft className={`w-4 h-4 text-muted-foreground transition-transform ${!sidebarOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
        <nav aria-label="Danh mục quản trị" className="grid max-h-[50vh] grid-cols-2 gap-1 overflow-y-auto p-2 md:block md:max-h-none md:flex-1 md:space-y-1 md:overflow-y-auto">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => { setTab(t.id); if (window.innerWidth < 768) setSidebarOpen(false); }}
              aria-current={tab === t.id ? "page" : undefined}
              className={`min-w-0 md:w-full flex items-center gap-2 md:gap-3 px-2.5 md:px-3 py-2.5 rounded-lg text-left text-xs md:text-sm font-medium transition-all ${
                tab === t.id ? "gradient-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}>
              <t.icon className="size-4 md:size-5 shrink-0" />
              <span className={sidebarOpen ? "truncate" : "truncate md:hidden"}>{t.name}</span>
            </button>
          ))}
        </nav>
        <div className="p-2 border-t border-border flex flex-col gap-1 md:block md:space-y-1">
          <a href="/" className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold gradient-primary text-primary-foreground hover:opacity-90 transition-all">
            <ChevronLeft className="w-5 h-5 shrink-0" /><span className={sidebarOpen ? "inline" : "hidden md:hidden"}>Về trang chủ Shop</span>
          </a>
          <button onClick={signOut} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-muted transition-all">
            <LogOut className="w-5 h-5 shrink-0" /><span className={sidebarOpen ? "inline" : "hidden md:hidden"}>Đăng xuất</span>
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-auto p-3 sm:p-6">
        <div className="max-w-6xl mx-auto">
          {tab === "overview" && <AdminOverview />}
          {tab === "orders" && <AdminOrders />}
          {tab === "boost_orders" && <AdminBoostOrders />}
          {tab === "robux_orders" && <AdminRobuxOrders />}
          {tab === "users" && <AdminUsers />}
          {tab === "topups" && <AdminTopups />}
          {tab === "card_api" && <AdminCardApiSettings />}
          {tab === "products" && <AdminProducts />}
          {tab === "categories" && <AdminCategories />}
          {tab === "discounts" && <AdminDiscountCodes />}
          {tab === "ctv" && <AdminCTV />}
          {tab === "shop_settings" && <AdminShopSettings />}
        </div>
      </main>
    </div>
  );
};

export default Admin;
