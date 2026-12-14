import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Users,
  CreditCard,
  Package,
  LayoutDashboard,
  LogOut,
  ChevronLeft,
  Gamepad2,
  ShoppingBag,
  FolderOpen,
  Tag,
  UserPlus,
  FileText,
  Rocket,
  Server,
  Coins,
  Menu,
  X,
  Search,
  ExternalLink,
} from "lucide-react";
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

type Tab =
  | "overview"
  | "users"
  | "topups"
  | "products"
  | "orders"
  | "categories"
  | "discounts"
  | "ctv"
  | "shop_settings"
  | "boost_orders"
  | "card_api"
  | "robux_orders";

interface NavItem {
  id: Tab;
  name: string;
  group: string;
  icon: typeof LayoutDashboard;
}

const ALL_TABS: NavItem[] = [
  { id: "overview", name: "Tổng quan", group: "Đơn hàng & Dịch vụ", icon: LayoutDashboard },
  { id: "orders", name: "Đơn hàng", group: "Đơn hàng & Dịch vụ", icon: ShoppingBag },
  { id: "boost_orders", name: "Đơn cày thuê", group: "Đơn hàng & Dịch vụ", icon: Rocket },
  { id: "robux_orders", name: "Đơn Robux", group: "Đơn hàng & Dịch vụ", icon: Coins },

  { id: "topups", name: "Duyệt nạp tiền", group: "Tài chính & Thành viên", icon: CreditCard },
  { id: "card_api", name: "API gạch thẻ", group: "Tài chính & Thành viên", icon: Server },
  { id: "users", name: "Người dùng", group: "Tài chính & Thành viên", icon: Users },
  { id: "ctv", name: "Cấp quyền CTV", group: "Tài chính & Thành viên", icon: UserPlus },

  { id: "categories", name: "Danh mục", group: "Sản phẩm & Danh mục", icon: FolderOpen },
  { id: "products", name: "Sản phẩm", group: "Sản phẩm & Danh mục", icon: Package },
  { id: "discounts", name: "Mã giảm giá", group: "Sản phẩm & Danh mục", icon: Tag },

  { id: "shop_settings", name: "Cấu hình Shop", group: "Hệ thống & Shop", icon: FileText },
];

const VALID_TABS = new Set<string>(ALL_TABS.map((t) => t.id));

const Admin = () => {
  const { user, signOut, loading } = useAuth();
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);
  const [menuSearch, setMenuSearch] = useState("");

  const [tab, setTab] = useState<Tab>(() => {
    const saved = localStorage.getItem("admin_tab");
    return saved && VALID_TABS.has(saved) ? (saved as Tab) : "overview";
  });

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem("admin_tab", tab);
  }, [tab]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate("/dang-nhap");
      return;
    }
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .then(({ data }) => {
        if (data && data.length > 0) setIsAdmin(true);
        else navigate("/");
        setChecking(false);
      });
  }, [user, loading, navigate]);

  const groupedTabs = useMemo(() => {
    const keyword = menuSearch.trim().toLowerCase();
    const filtered = keyword
      ? ALL_TABS.filter(
          (item) =>
            item.name.toLowerCase().includes(keyword) ||
            item.group.toLowerCase().includes(keyword)
        )
      : ALL_TABS;

    const groups: { group: string; items: NavItem[] }[] = [];
    filtered.forEach((item) => {
      const existing = groups.find((g) => g.group === item.group);
      if (existing) existing.items.push(item);
      else groups.push({ group: item.group, items: [item] });
    });
    return groups;
  }, [menuSearch]);

  if (loading || checking) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-primary font-display text-xl animate-pulse-neon">
          Đang tải trang quản trị...
        </div>
      </div>
    );
  }
  if (!isAdmin) return null;

  const activeTabInfo = ALL_TABS.find((t) => t.id === tab) || ALL_TABS[0];

  const handleSelectTab = (nextTab: Tab) => {
    setTab(nextTab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-muted/30 text-foreground flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden sticky top-0 z-30 bg-card border-b border-border px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-2xs">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg gradient-primary text-primary-foreground flex items-center justify-center shrink-0">
            <Gamepad2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Quản trị DICHVUROBLOX4.STORE
            </span>
            <span className="block truncate text-sm font-bold text-foreground">
              {activeTabInfo.name}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? "Đóng menu quản trị" : "Mở menu quản trị"}
          aria-expanded={mobileMenuOpen}
          className="shrink-0 rounded-lg border border-border bg-muted p-2 text-foreground hover:bg-muted/80"
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-card border-b border-border p-3 space-y-3 max-h-[70vh] overflow-y-auto z-20">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              placeholder="Tìm nhanh mục quản trị..."
              className="w-full rounded-lg border border-border bg-muted/60 pl-9 pr-3 py-2 text-xs outline-none focus:border-primary"
            />
          </div>

          {groupedTabs.map((g) => (
            <div key={g.group} className="space-y-1">
              <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {g.group}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {g.items.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-left transition-all ${
                        active
                          ? "gradient-primary text-primary-foreground shadow-2xs"
                          : "bg-muted/50 text-foreground hover:bg-muted"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="pt-2 border-t border-border flex items-center gap-2">
            <Link
              to="/"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-2 text-xs font-semibold hover:bg-muted/80"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Về trang chủ</span>
            </Link>
            <button
              type="button"
              onClick={() => signOut()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-destructive/10 text-destructive px-3 py-2 text-xs font-semibold hover:bg-destructive/20"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col bg-card border-r border-border shrink-0 transition-all duration-200 ${
          sidebarOpen ? "w-64" : "w-[72px]"
        }`}
      >
        <div className="h-16 px-3.5 border-b border-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl gradient-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-xs">
              <Gamepad2 className="w-5 h-5" />
            </div>
            {sidebarOpen && (
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-black tracking-wide text-primary truncate">
                  ADMIN PANEL
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  dichvuroblox4.store
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? "Thu gọn menu" : "Mở rộng menu"}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
          >
            <ChevronLeft
              className={`w-4 h-4 transition-transform ${
                !sidebarOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        {sidebarOpen && (
          <div className="px-3 pt-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Tìm mục nhanh..."
                className="w-full rounded-lg border border-border bg-muted/50 pl-8 pr-2.5 py-1.5 text-xs outline-none focus:border-primary"
              />
            </div>
          </div>
        )}

        <nav
          aria-label="Danh mục quản trị"
          className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4"
        >
          {groupedTabs.map((g) => (
            <div key={g.group} className="space-y-1">
              {sidebarOpen && (
                <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {g.group}
                </p>
              )}
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={!sidebarOpen ? item.name : undefined}
                    onClick={() => handleSelectTab(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`w-full flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                      active
                        ? "gradient-primary text-primary-foreground font-semibold shadow-2xs"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/80"
                    } ${!sidebarOpen ? "justify-center" : ""}`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {sidebarOpen && <span className="truncate">{item.name}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-2.5 border-t border-border space-y-1">
          <Link
            to="/"
            title={!sidebarOpen ? "Về trang chủ Shop" : undefined}
            className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold border border-border bg-muted/60 hover:bg-muted text-foreground transition-colors ${
              !sidebarOpen ? "justify-center" : ""
            }`}
          >
            <ExternalLink className="w-4 h-4 shrink-0 text-primary" />
            {sidebarOpen && <span className="truncate">Về trang chủ Shop</span>}
          </Link>

          <button
            type="button"
            onClick={() => signOut()}
            title={!sidebarOpen ? "Đăng xuất" : undefined}
            className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer ${
              !sidebarOpen ? "justify-center" : ""
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {sidebarOpen && <span className="truncate">Đăng xuất</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 flex-1 flex flex-col">
        {/* Desktop Top Bar */}
        <header className="hidden md:flex h-16 bg-card border-b border-border px-6 items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {activeTabInfo.group}
            </span>
            <span className="text-muted-foreground">/</span>
            <h2 className="text-sm font-bold text-foreground truncate">
              {activeTabInfo.name}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-muted-foreground max-w-[200px] truncate">
              {user?.email}
            </span>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background hover:bg-muted px-3 py-1.5 text-xs font-semibold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Xem Shop</span>
            </Link>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-3.5 sm:p-6">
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
    </div>
  );
};

export default Admin;
