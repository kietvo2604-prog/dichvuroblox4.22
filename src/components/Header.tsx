import {
  Search,
  ShoppingCart,
  ChevronDown,
  LogOut,
  User,
  Shield,
  Package,
  CreditCard,
  Newspaper,
  Home,
  Phone,
  Mail,
  LayoutGrid,
  Menu,
  X,
  FileText,
  Gamepad2,
  Gift,
  History,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { supabase } from "@/integrations/supabase/client";
import { TopRightControls } from "./TopRightControls";

const DEFAULT_AVATAR_URL =
  "https://ywgtziyzczxubmqqytpi.supabase.co/storage/v1/object/public/images/1797517866571-fd111tgknv1.png";

type Category = { id: string; name: string; slug: string; image_url: string | null };

const Header = () => {
  const { user, signOut } = useAuth();
  const { formatPrice, t } = useStorePrefs();
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;

  const [searchQuery, setSearchQuery] = useState("");
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [mobileTopupOpen, setMobileTopupOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [topupOpen, setTopupOpen] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const [isAdmin, setIsAdmin] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_AVATAR_URL);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [profileDisplayName, setProfileDisplayName] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [hotline, setHotline] = useState("0987672604");
  const [email, setEmail] = useState("voanhkietcskh@gmail.com");
  const [categories, setCategories] = useState<Category[]>([]);
  const [isTouch, setIsTouch] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const topupRef = useRef<HTMLDivElement>(null);
  const productRef = useRef<HTMLDivElement>(null);
  const userMenuTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const topupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const productTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHoverTimer = (timer: React.MutableRefObject<ReturnType<typeof setTimeout> | null>) => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  const delayClose = (
    timer: React.MutableRefObject<ReturnType<typeof setTimeout> | null>,
    setter: (v: boolean) => void
  ) => {
    clearHoverTimer(timer);
    timer.current = setTimeout(() => setter(false), 180);
  };

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
    supabase
      .from("shop_settings")
      .select("key,value")
      .in("key", ["shop_logo_url", "shop_logo", "shop_hotline", "shop_email"])
      .then(({ data }) => {
        const map: Record<string, string> = {};
        data?.forEach((r) => {
          if (r.value) map[r.key] = r.value;
        });
        if (map.shop_logo_url || map.shop_logo) setLogoUrl(map.shop_logo_url || map.shop_logo);
        if (map.shop_hotline) setHotline(map.shop_hotline);
        if (map.shop_email) setEmail(map.shop_email);
      });
    supabase
      .from("categories")
      .select("id,name,slug,image_url")
      .order("sort_order")
      .then(({ data }) => {
        setCategories((data as Category[]) || []);
      });
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
    if (!user) {
      setIsAdmin(false);
      setBalance(null);
      setAvatarUrl(DEFAULT_AVATAR_URL);
      setProfileDisplayName(null);
      return;
    }
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .then(({ data }) => {
        setIsAdmin(!!(data && data.length > 0));
      });
    supabase
      .from("profiles")
      .select("balance, avatar_url, display_name")
      .eq("user_id", user.id)
      .single()
      .then(({ data }) => {
        setBalance(data?.balance ?? 0);
        const rawAvt = data?.avatar_url?.trim() || "";
        const resolvedAvatar =
          !rawAvt || rawAvt.includes("default-avatar.png") ? DEFAULT_AVATAR_URL : rawAvt;
        setAvatarUrl(resolvedAvatar);
        setProfileDisplayName(data?.display_name || null);
      });
  }, [user]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
      if (topupRef.current && !topupRef.current.contains(e.target as Node)) setTopupOpen(false);
      if (productRef.current && !productRef.current.contains(e.target as Node)) setProductOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/?search=${encodeURIComponent(searchQuery.trim())}`);
      setMobileSearchOpen(false);
      setDesktopSearchOpen(false);
    }
  };

  const goMobile = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const displayName =
    profileDisplayName || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";
  const isTopupActive = ["/nap-tien", "/nap-the", "/nap-ngan-hang"].some((p) =>
    currentPath.startsWith(p)
  );

  const navLinkCls = (active: boolean) =>
    `relative flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-extrabold uppercase tracking-wide transition-colors ${
      active
        ? "text-red-600 bg-red-50"
        : "text-gray-800 hover:text-red-600 hover:bg-red-50/70"
    }`;

  return (
    <>
      <header
        className={`sticky top-0 z-50 bg-white border-b border-gray-200 transition-shadow duration-200 ${
          isScrolled ? "shadow-md" : "shadow-sm"
        }`}
      >
        {/* Mobile header: 3 gạch trái - Logo giữa - Tìm kiếm phải */}
        <div className="md:hidden">
          <div className="px-3 h-14 flex items-center justify-between">
            <button
              type="button"
              aria-label={t("Mở menu", "Open menu")}
              onClick={() => setMobileOpen(true)}
              className="h-9 w-9 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 flex items-center justify-center text-gray-800 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <a href="/" className="flex items-center gap-2 shrink-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="DichVuRoblox4"
                  className="h-9 w-9 rounded-lg object-cover border border-gray-100"
                  onError={() => setLogoUrl(null)}
                />
              ) : (
                <div className="h-9 w-9 rounded-lg bg-red-600 flex items-center justify-center text-white font-display text-sm font-black">
                  DV
                </div>
              )}
              <span className="font-display text-base font-black tracking-tight text-red-600">
                DichVuRoblox4
              </span>
            </a>

            <button
              type="button"
              aria-label={t("Tìm kiếm", "Search")}
              onClick={() => setMobileSearchOpen((prev) => !prev)}
              className="h-9 w-9 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 flex items-center justify-center text-gray-800 transition-colors"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
          </div>

          {mobileSearchOpen && (
            <form onSubmit={handleSearch} className="px-3 pb-3">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("Tìm acc, mã số, dịch vụ...", "Search accounts, ID, services...")}
                  autoFocus
                  className="w-full h-10 bg-gray-100 border border-gray-200 rounded-lg pl-4 pr-11 text-xs text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                />
                <button
                  type="submit"
                  aria-label={t("Gửi tìm kiếm", "Submit search")}
                  className="absolute right-1 top-1 h-8 w-8 rounded-md bg-red-600 hover:bg-red-700 flex items-center justify-center transition-colors"
                >
                  <Search className="w-4 h-4 text-white" />
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Desktop 1-tier clean white header (Shop Đậu Hủ style) */}
        <div className="hidden md:block">
          <div className="container mx-auto px-4 h-[68px] flex items-center gap-4">
            {/* Logo trái */}
            <a href="/" className="flex items-center gap-2.5 shrink-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="DichVuRoblox4"
                  className="h-11 w-11 rounded-xl object-cover border border-gray-200 shadow-sm"
                  onError={() => setLogoUrl(null)}
                />
              ) : (
                <div className="h-11 w-11 rounded-xl bg-red-600 flex items-center justify-center text-white font-display text-lg font-black shadow-sm">
                  DV
                </div>
              )}
              <div className="leading-tight">
                <div className="font-display text-lg font-black tracking-tight text-red-600">
                  DichVuRoblox4
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  {t("Shop Acc Uy Tín", "Trusted Roblox Shop")}
                </div>
              </div>
            </a>

            {/* Menu giữa */}
            <nav className="flex items-center gap-1 mx-auto">
              <button onClick={() => navigate("/")} className={navLinkCls(currentPath === "/")}>
                <Home className="w-4 h-4" />
                <span>{t("Trang chủ", "Home")}</span>
              </button>

              {/* Dropdown Kho Acc / Sản phẩm */}
              <div
                className="relative"
                ref={productRef}
                onMouseEnter={
                  isTouch
                    ? undefined
                    : () => {
                        clearHoverTimer(productTimer);
                        setProductOpen(true);
                      }
                }
                onMouseLeave={isTouch ? undefined : () => delayClose(productTimer, setProductOpen)}
              >
                <button
                  onClick={() => setProductOpen(!productOpen)}
                  className={navLinkCls(
                    currentPath.startsWith("/danh-muc") ||
                      (currentPath === "/" && new URLSearchParams(location.search).get("cat") === "all")
                  )}
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>{t("Kho acc", "Accounts")}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${productOpen ? "rotate-180" : ""}`} />
                </button>
                {productOpen && (
                  <div className="absolute top-full left-0 pt-2 z-50">
                    <div className="bg-white border border-gray-200 rounded-xl shadow-xl py-2 min-w-[260px] max-w-[320px]">
                      <div className="px-3.5 pb-2 border-b border-gray-100 mb-1">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-600">
                          {t("Danh mục sản phẩm", "Product Categories")}
                        </span>
                      </div>
                      {categories.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-gray-500">
                          {t("Chưa có danh mục nào.", "No categories available.")}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-0.5 max-h-[340px] overflow-y-auto px-1.5">
                          {categories.map((cat) => (
                            <button
                              key={cat.id}
                              onClick={() => {
                                navigate(`/danh-muc/${cat.slug}`);
                                setProductOpen(false);
                              }}
                              className="flex items-center gap-3 w-full px-2.5 py-2 text-sm text-gray-800 hover:bg-red-50 hover:text-red-600 rounded-lg text-left transition-colors"
                            >
                              {cat.image_url ? (
                                <img
                                  src={cat.image_url}
                                  alt={cat.name}
                                  className="w-7 h-7 object-contain rounded"
                                  onError={(e) => {
                                    e.currentTarget.style.display = "none";
                                  }}
                                />
                              ) : (
                                <div className="w-7 h-7 rounded bg-red-50 flex items-center justify-center">
                                  <Gamepad2 className="w-4 h-4 text-red-600" />
                                </div>
                              )}
                              <span className="font-semibold truncate">{t(cat.name)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="border-t border-gray-100 mt-1 pt-1 px-1.5">
                        <button
                          onClick={() => {
                            navigate("/");
                            setProductOpen(false);
                          }}
                          className="flex items-center gap-2 w-full px-2.5 py-2 text-sm font-bold text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <LayoutGrid className="w-4 h-4" /> {t("Xem tất cả sản phẩm", "View all products")}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Dropdown Nạp thẻ */}
              <div
                className="relative"
                ref={topupRef}
                onMouseEnter={
                  isTouch
                    ? undefined
                    : () => {
                        clearHoverTimer(topupTimer);
                        setTopupOpen(true);
                      }
                }
                onMouseLeave={isTouch ? undefined : () => delayClose(topupTimer, setTopupOpen)}
              >
                <button onClick={() => setTopupOpen(!topupOpen)} className={navLinkCls(isTopupActive)}>
                  <CreditCard className="w-4 h-4" />
                  <span>{t("Nạp thẻ", "Top Up")}</span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-red-600 text-white leading-none">
                    HOT
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${topupOpen ? "rotate-180" : ""}`} />
                </button>
                {topupOpen && (
                  <div className="absolute top-full left-0 pt-2 z-50">
                    <div className="bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 min-w-[200px]">
                      <button
                        onClick={() => {
                          navigate("/nap-ngan-hang");
                          setTopupOpen(false);
                        }}
                        className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm font-semibold text-gray-800 hover:bg-red-50 hover:text-red-600 transition-colors"
                      >
                        <CreditCard className="w-4 h-4 text-red-600" /> {t("Ngân hàng (Auto)", "Bank Transfer")}
                      </button>
                      <button
                        onClick={() => {
                          navigate("/nap-the");
                          setTopupOpen(false);
                        }}
                        className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm font-semibold text-gray-800 hover:bg-red-50 hover:text-red-600 transition-colors"
                      >
                        <CreditCard className="w-4 h-4 text-red-600" /> {t("Thẻ cào", "Scratch Card")}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={() => navigate("/lich-su-mua")}
                className={navLinkCls(currentPath.startsWith("/lich-su"))}
              >
                <Package className="w-4 h-4" />
                <span>{t("Đơn hàng", "Orders")}</span>
              </button>
            </nav>

            {/* Hành động phải */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label={t("Tìm kiếm", "Search")}
                onClick={() => setDesktopSearchOpen((prev) => !prev)}
                className="h-10 w-10 rounded-lg border border-gray-200 bg-gray-50 hover:bg-red-50 hover:border-red-200 hover:text-red-600 flex items-center justify-center text-gray-700 transition-colors"
              >
                {desktopSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
              </button>

              <TopRightControls />

              {user ? (
                <div
                  className="relative"
                  ref={userMenuRef}
                  onMouseEnter={
                    isTouch
                      ? undefined
                      : () => {
                          clearHoverTimer(userMenuTimer);
                          setUserMenuOpen(true);
                        }
                  }
                  onMouseLeave={isTouch ? undefined : () => delayClose(userMenuTimer, setUserMenuOpen)}
                >
                  <button
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="flex items-center gap-2.5 pl-1.5 pr-3 h-10 rounded-lg border border-gray-200 bg-white hover:border-red-300 hover:bg-red-50/40 transition-colors"
                  >
                    {!avatarFailed && avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="w-7 h-7 rounded-md object-cover shrink-0"
                        onError={() => setAvatarFailed(true)}
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-md bg-red-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                        {displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="flex flex-col items-start leading-tight">
                      <span className="text-[11px] font-extrabold text-gray-900 max-w-[105px] truncate uppercase">
                        {displayName}
                      </span>
                      <span className="text-[11px] font-extrabold text-red-600 font-mono">
                        {formatPrice(balance ?? 0)}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-gray-500 transition-transform ${
                        userMenuOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {userMenuOpen && (
                    <div className="absolute top-full right-0 pt-2 z-50">
                      <div className="bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 min-w-[220px]">
                        <div className="px-4 py-2.5 border-b border-gray-100">
                          <p className="text-sm font-bold text-gray-900">{displayName}</p>
                          <p className="text-xs text-gray-500 truncate">{user.email}</p>
                        </div>
                        <a
                          href="/trang-ca-nhan"
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-red-50 hover:text-red-600"
                        >
                          <User className="w-4 h-4" /> {t("Trang cá nhân", "Profile")}
                        </a>
                        <a
                          href="/lich-su-mua"
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-red-50 hover:text-red-600"
                        >
                          <ShoppingCart className="w-4 h-4" /> {t("Đơn hàng của tôi", "My Orders")}
                        </a>
                        <a
                          href="/gioi-thieu"
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-red-50 hover:text-red-600"
                        >
                          <Gift className="w-4 h-4 text-red-600" /> {t("Giới thiệu (8% nạp)", "Referrals (8% top-up)")}
                        </a>
                        {isAdmin && (
                          <a
                            href="/admin"
                            className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50"
                          >
                            <Shield className="w-4 h-4" /> Admin Panel
                          </a>
                        )}
                        <div className="border-t border-gray-100 mt-1 pt-1">
                          <button
                            onClick={() => {
                              signOut();
                              setUserMenuOpen(false);
                            }}
                            className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                          >
                            <LogOut className="w-4 h-4" /> {t("Đăng xuất", "Sign Out")}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <a
                  href="/dang-nhap"
                  className="flex items-center gap-2 px-5 h-10 bg-red-600 hover:bg-red-700 rounded-lg font-extrabold text-[13px] uppercase tracking-wide text-white shadow-sm transition-colors"
                >
                  <User className="w-4 h-4" />
                  <span>{t("Đăng nhập", "Sign In")}</span>
                </a>
              )}
            </div>
          </div>

          {/* Ô tìm kiếm xổ xuống khi bấm icon kính lúp trên desktop */}
          {desktopSearchOpen && (
            <div className="border-t border-gray-100 bg-gray-50">
              <form onSubmit={handleSearch} className="container mx-auto px-4 py-3 flex items-center gap-2 max-w-2xl">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("Tìm kiếm acc Blox Fruits, mã số, dịch vụ cày thuê...", "Search products...")}
                  autoFocus
                  className="flex-1 h-10 bg-white border border-gray-300 rounded-lg px-4 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                />
                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors"
                >
                  {t("Tìm", "Search")}
                </button>
              </form>
            </div>
          )}
        </div>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[9999] md:hidden isolate">
          <div className="fixed inset-0 z-[9999] bg-black/50" onClick={() => setMobileOpen(false)} />

          <aside className="fixed top-0 left-0 bottom-0 z-[10000] w-[82vw] max-w-[320px] bg-white text-gray-900 shadow-2xl border-r border-gray-200 flex flex-col overflow-y-auto">
            <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
              <button type="button" onClick={() => goMobile("/")} className="flex items-center gap-2 text-left">
                {logoUrl ? (
                  <img src={logoUrl} alt="DichVuRoblox4" className="w-8 h-8 rounded-lg object-cover" />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white font-display text-sm font-black">
                    DV
                  </div>
                )}
                <span className="font-display text-base font-black text-red-600">DichVuRoblox4</span>
              </button>

              <button
                type="button"
                aria-label={t("Đóng menu", "Close menu")}
                onClick={() => setMobileOpen(false)}
                className="w-8 h-8 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 flex items-center justify-center text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-gray-100 space-y-2.5 bg-gray-50">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => goMobile("/trang-ca-nhan")}
                    className="w-full py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <User className="w-4 h-4" />
                    <span className="truncate">{displayName}</span>
                  </button>
                  <div className="text-center text-sm font-semibold text-gray-700">
                    {t("Số dư:", "Balance:")}{" "}
                    <span className="font-mono font-extrabold text-red-600">{formatPrice(balance ?? 0)}</span>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => goMobile("/dang-nhap")}
                  className="w-full py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-sm uppercase tracking-wide flex items-center justify-center gap-2"
                >
                  <User className="w-4 h-4" />
                  <span>{t("Đăng nhập / Đăng ký", "Sign In / Sign Up")}</span>
                </button>
              )}
            </div>

            <div className="flex-1 px-2 py-2 space-y-0.5 text-sm font-semibold">
              <button
                type="button"
                onClick={() => goMobile("/")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg hover:bg-red-50 hover:text-red-600 text-left"
              >
                <Home className="w-4 h-4" />
                <span>{t("Trang chủ", "Home")}</span>
              </button>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileCatOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-lg hover:bg-red-50 hover:text-red-600 text-left"
                >
                  <span className="flex items-center gap-3">
                    <ShoppingCart className="w-4 h-4" />
                    <span>{t("Kho acc", "Accounts")}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${mobileCatOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileCatOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/")}
                      className="w-full text-left py-1.5 px-2.5 rounded-md text-xs text-red-600 font-bold hover:bg-red-50"
                    >
                      {t("Tất cả sản phẩm", "All products")}
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => goMobile(`/danh-muc/${cat.slug}`)}
                        className="w-full text-left py-1.5 px-2.5 rounded-md text-xs text-gray-700 hover:bg-red-50 hover:text-red-600 truncate"
                      >
                        {t(cat.name)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileTopupOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-lg hover:bg-red-50 hover:text-red-600 text-left"
                >
                  <span className="flex items-center gap-3">
                    <CreditCard className="w-4 h-4" />
                    <span>{t("Nạp thẻ", "Top Up")}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${mobileTopupOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileTopupOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/nap-ngan-hang")}
                      className="w-full text-left py-1.5 px-2.5 rounded-md text-xs hover:bg-red-50 hover:text-red-600"
                    >
                      {t("Ngân hàng (Auto)", "Bank (Auto)")}
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/nap-the")}
                      className="w-full text-left py-1.5 px-2.5 rounded-md text-xs hover:bg-red-50 hover:text-red-600"
                    >
                      {t("Thẻ cào", "Scratch Card")}
                    </button>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-lg hover:bg-red-50 hover:text-red-600 text-left"
                >
                  <span className="flex items-center gap-3">
                    <History className="w-4 h-4" />
                    <span>{t("Lịch sử", "History")}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${mobileHistoryOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileHistoryOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/lich-su-mua")}
                      className="w-full text-left py-1.5 px-2.5 rounded-md text-xs hover:bg-red-50 hover:text-red-600"
                    >
                      {t("Đơn hàng đã mua", "Purchased Orders")}
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/lich-su-nap")}
                      className="w-full text-left py-1.5 px-2.5 rounded-md text-xs hover:bg-red-50 hover:text-red-600"
                    >
                      {t("Lịch sử nạp tiền", "Top-Up History")}
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/bien-dong-so-du")}
                      className="w-full text-left py-1.5 px-2.5 rounded-md text-xs hover:bg-red-50 hover:text-red-600"
                    >
                      {t("Biến động số dư", "Balance History")}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => goMobile("/gioi-thieu")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg hover:bg-red-50 hover:text-red-600 text-left"
              >
                <Gift className="w-4 h-4 text-red-600" />
                <span>{t("Giới thiệu (8% nạp)", "Referrals (8% top-up)")}</span>
              </button>

              <button
                type="button"
                onClick={() => goMobile("/faq")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg hover:bg-red-50 hover:text-red-600 text-left"
              >
                <Newspaper className="w-4 h-4" />
                <span>Blogs / FAQ</span>
              </button>

              <button
                type="button"
                onClick={() => goMobile("/quy-dinh-nap-the")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg hover:bg-red-50 hover:text-red-600 text-left"
              >
                <FileText className="w-4 h-4" />
                <span>{t("Quy định", "Rules")}</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => goMobile("/admin")}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg hover:bg-red-50 text-left text-red-600 font-bold"
                >
                  <Shield className="w-4 h-4" />
                  <span>Admin Panel</span>
                </button>
              )}

              {user && (
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg hover:bg-red-50 text-left text-red-600"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t("Đăng xuất", "Sign Out")}</span>
                </button>
              )}
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50 space-y-2 text-xs">
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-red-600 shrink-0" />
                <span className="font-bold text-gray-900">{hotline}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-red-600 shrink-0" />
                <span className="font-medium text-gray-600 truncate">{email}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};

export default Header;
