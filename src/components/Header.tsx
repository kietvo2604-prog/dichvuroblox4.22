import { Search, ShoppingCart, Heart, MessageCircle, ChevronDown, LogOut, User, Shield, Globe, Coins, Package, CreditCard, Newspaper, Home, Phone, Mail, LayoutGrid, Menu, X, FileText, Gamepad2, Wallet, Gift } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import ThemeToggle from "./ThemeToggle";

const DEFAULT_AVATAR_URL = "https://www.shopkietz.store/images/default-avatar.png";

type Category = { id: string; name: string; slug: string; image_url: string | null; };

const Header = () => {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;
  const [searchQuery, setSearchQuery] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [topupOpen, setTopupOpen] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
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
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
  };
  const delayClose = (timer: React.MutableRefObject<ReturnType<typeof setTimeout> | null>, setter: (v: boolean) => void) => {
    clearHoverTimer(timer);
    timer.current = setTimeout(() => setter(false), 180);
  };

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 36);
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        setIsInputFocused(true);
      }
    };

    const handleFocusOut = () => {
      setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        if (
          !active ||
          (active.tagName !== "INPUT" &&
            active.tagName !== "TEXTAREA" &&
            active.tagName !== "SELECT")
        ) {
          setIsInputFocused(false);
        }
      }, 120);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, []);

  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
    supabase.from("shop_settings").select("key,value").in("key", ["shop_logo_url", "shop_hotline", "shop_email"]).then(({ data }) => {
      data?.forEach((r) => {
        if (r.key === "shop_logo_url" && r.value) setLogoUrl(r.value);
        if (r.key === "shop_hotline" && r.value) setHotline(r.value);
        if (r.key === "shop_email" && r.value) setEmail(r.value);
      });
    });
    supabase.from("categories").select("id,name,slug,image_url").order("sort_order").then(({ data }) => {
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
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").then(({ data }) => {
      setIsAdmin(!!(data && data.length > 0));
    });
    supabase.from("profiles").select("balance, avatar_url, display_name").eq("user_id", user.id).single().then(({ data }) => {
      setBalance(data?.balance ?? 0);
      const resolvedAvatar = data?.avatar_url?.trim() || DEFAULT_AVATAR_URL;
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
    if (searchQuery.trim()) navigate(`/?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const displayName = profileDisplayName || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";
  const isTopupActive = ["/nap-tien", "/nap-the", "/nap-ngan-hang"].some(p => currentPath.startsWith(p));
  const isMobileCompact = isScrolled || isInputFocused;

  const NavPill = ({ icon: Icon, label, path, badge, active, onClick }: any) => (
    <button
      onClick={onClick || (() => navigate(path))}
      className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all ${
        active ? "bg-primary/10 text-primary" : "text-foreground/80 hover:bg-primary/5 hover:text-primary"
      }`}
    >
      <Icon className="w-4 h-4" />
      <span>{label}</span>
      {badge && (
        <span className="ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gradient-to-r from-orange-500 to-red-500 text-white leading-none">
          {badge}
        </span>
      )}
    </button>
  );

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-md shadow-sm transition-all duration-200">
      {/* Top blue gradient bar */}
      <div className="brand-gradient text-white">
        <div
          className={`container mx-auto px-3 sm:px-4 flex items-center justify-between transition-all duration-200 ${
            isMobileCompact ? "h-8 md:h-11" : "h-9 md:h-11"
          }`}
        >
          <nav className="hidden sm:flex items-center gap-1 sm:gap-2 text-sm font-medium">
            <a href="/quy-dinh-nap-the" className="px-3 py-1.5 hover:bg-white/15 rounded-md transition-colors">Chính sách</a>
            <a href="/faq" className="px-3 py-1.5 hover:bg-white/15 rounded-md transition-colors">FAQ</a>
            <a href="/faq" className="px-3 py-1.5 hover:bg-white/15 rounded-md transition-colors">Liên Hệ</a>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              className={`flex items-center gap-1 px-2 sm:px-3 rounded-full bg-white/15 hover:bg-white/25 font-medium transition-all ${
                isMobileCompact ? "h-6 text-xs md:h-8 md:text-sm" : "h-7 text-xs md:h-8 md:text-sm"
              }`}
            >
              <Globe className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> Vietnamese <ChevronDown className="w-3 h-3" />
            </button>
            <button
              className={`flex items-center gap-1 px-2 sm:px-3 rounded-full bg-white/15 hover:bg-white/25 font-medium transition-all ${
                isMobileCompact ? "h-6 text-xs md:h-8 md:text-sm" : "h-7 text-xs md:h-8 md:text-sm"
              }`}
            >
              <Coins className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> VND <ChevronDown className="w-3 h-3" />
            </button>
            <div
              className={`[&_button]:!bg-white/15 [&_button:hover]:!bg-white/25 [&_button]:!text-white [&_button]:!border-0 [&_button]:!rounded-full transition-all ${
                isMobileCompact
                  ? "[&_button]:!h-6 [&_button]:!w-6 md:[&_button]:!h-8 md:[&_button]:!w-8"
                  : "[&_button]:!h-7 [&_button]:!w-7 md:[&_button]:!h-8 md:[&_button]:!w-8"
              }`}
            >
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>

      {/* Middle row: logo, search, actions */}
      <div className="bg-background border-b border-border/50">
        <div
          className={`container mx-auto px-3 sm:px-4 flex items-center gap-2 sm:gap-4 transition-all duration-200 ${
            isMobileCompact ? "py-1.5 md:py-4" : "py-2.5 md:py-4"
          }`}
        >
          <a href="/" className="shrink-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Logo"
                className={`rounded-xl object-cover shadow-md transition-all duration-200 ${
                  isMobileCompact ? "h-9 w-9 md:h-16 md:w-16" : "h-11 w-11 sm:h-14 sm:w-14 md:h-16 md:w-16"
                }`}
                onError={() => setLogoUrl(null)}
              />
            ) : (
              <div
                className={`rounded-xl brand-gradient flex items-center justify-center text-white font-display shadow-md transition-all duration-200 ${
                  isMobileCompact ? "h-9 w-9 text-sm md:h-16 md:w-16 md:text-xl" : "h-11 w-11 text-base sm:h-14 sm:w-14 md:h-16 md:w-16 md:text-xl"
                }`}
              >
                SK
              </div>
            )}
          </a>

          <form onSubmit={handleSearch} className="flex-1 hidden md:block">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm sản phẩm..."
                className="w-full h-12 bg-muted/60 rounded-full pl-6 pr-14 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all"
              />
              <button type="submit" aria-label="Tìm kiếm" className="absolute right-1.5 top-1.5 h-9 w-9 rounded-full brand-gradient flex items-center justify-center hover:opacity-90">
                <Search className="w-4 h-4 text-white" />
              </button>
            </div>
          </form>

          <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
            <button
              onClick={() => navigate("/lich-su-mua")}
              title="Đơn hàng"
              className={`header-compact-hide rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center transition-all ${
                isMobileCompact ? "h-9 w-9 md:h-11 md:w-11" : "h-10 w-10 md:h-11 md:w-11"
              }`}
            >
              <ShoppingCart className="w-4 h-4 md:w-5 md:h-5 text-foreground/70" />
            </button>
            <button
              onClick={() => navigate("/trang-ca-nhan")}
              title="Yêu thích"
              className={`header-compact-hide rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center transition-all ${
                isMobileCompact ? "h-9 w-9 md:h-11 md:w-11" : "h-10 w-10 md:h-11 md:w-11"
              }`}
            >
              <Heart className="w-4 h-4 md:w-5 md:h-5 text-foreground/70" />
            </button>
            <a
              href="https://discord.gg/shopkietz"
              target="_blank"
              rel="noopener"
              title="Hỗ trợ"
              className={`rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center transition-all ${
                isMobileCompact ? "h-9 w-9 md:h-11 md:w-11" : "h-10 w-10 md:h-11 md:w-11"
              }`}
            >
              <MessageCircle className="w-4 h-4 md:w-5 md:h-5 text-foreground/70" />
            </a>

            {user ? (
              <div className="relative" ref={userMenuRef} onMouseEnter={isTouch ? undefined : () => { clearHoverTimer(userMenuTimer); setUserMenuOpen(true); }} onMouseLeave={isTouch ? undefined : () => delayClose(userMenuTimer, setUserMenuOpen)}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className={`flex items-center gap-2 pl-1.5 pr-2.5 sm:pr-3 rounded-full border border-border bg-card hover:bg-muted transition-all ${
                    isMobileCompact ? "h-9 md:h-11" : "h-10 md:h-11"
                  }`}
                >
                  {!avatarFailed && avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className={`rounded-full object-cover shrink-0 transition-all ${
                        isMobileCompact ? "w-7 h-7 md:w-9 md:h-9" : "w-8 h-8 md:w-9 md:h-9"
                      }`}
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    <div
                      className={`rounded-full brand-gradient flex items-center justify-center text-white text-xs md:text-sm font-bold shrink-0 transition-all ${
                        isMobileCompact ? "w-7 h-7 md:w-9 md:h-9" : "w-8 h-8 md:w-9 md:h-9"
                      }`}
                    >
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="hidden sm:flex flex-col items-start leading-tight">
                    <span className="text-xs font-bold text-foreground max-w-[110px] truncate uppercase">{displayName}</span>
                    <span className="text-[11px] font-semibold text-yellow-500">{(balance ?? 0).toLocaleString("vi-VN")}đ</span>
                  </div>
                  <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${userMenuOpen ? "rotate-180" : ""}`} />
                </button>
                {userMenuOpen && (
                  <div className="absolute top-full right-0 pt-2 z-50">
                    <div className="bg-card border border-border rounded-xl shadow-lg py-1 min-w-[220px] animate-fade-in">
                      <div className="px-4 py-2.5 border-b border-border">
                        <p className="text-sm font-semibold text-foreground">{displayName}</p>
                        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                      </div>
                      <a href="/trang-ca-nhan" className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground hover:bg-muted"><User className="w-4 h-4" /> Trang cá nhân</a>
                      <a href="/lich-su-mua" className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground hover:bg-muted"><ShoppingCart className="w-4 h-4" /> Đơn hàng của tôi</a>
                      <a href="/gioi-thieu" className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground hover:bg-muted"><Gift className="w-4 h-4 text-primary" /> Giới thiệu (8% nạp)</a>
                      {isAdmin && (
                        <a href="/admin" className="flex items-center gap-2 px-4 py-2.5 text-sm text-primary hover:bg-muted"><Shield className="w-4 h-4" /> Admin Panel</a>
                      )}
                      <div className="border-t border-border mt-1">
                        <button onClick={() => { signOut(); setUserMenuOpen(false); }} className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-destructive hover:bg-muted"><LogOut className="w-4 h-4" /> Đăng xuất</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <a
                href="/dang-nhap"
                className={`flex items-center gap-1.5 px-3 sm:px-4 brand-gradient rounded-xl font-semibold text-xs sm:text-sm text-white hover:opacity-90 shadow-md transition-all ${
                  isMobileCompact ? "h-9 md:h-11" : "h-10 md:h-11"
                }`}
              >
                <User className="w-4 h-4" /><span className="hidden sm:inline">Đăng nhập</span>
              </a>
            )}

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className={`md:hidden rounded-xl border border-border bg-card flex items-center justify-center transition-all ${
                isMobileCompact ? "h-9 w-9" : "h-10 w-10"
              }`}
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile balance: thu gọn phía trên & tự thu nhỏ lại khi người dùng lướt xuống */}
        <div
          className={`md:hidden px-3 transition-all duration-200 ${
            isMobileCompact ? "pb-1.5" : "pb-2"
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border border-border bg-card transition-all duration-200 ${
              isMobileCompact ? "px-2.5 py-1.5 shadow-none" : "px-3 py-2 shadow-sm"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`flex shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-all duration-200 ${
                  isMobileCompact ? "size-7" : "size-8"
                }`}
              >
                <Wallet className={isMobileCompact ? "size-3.5" : "size-4"} aria-hidden="true" />
              </span>
              <div className="min-w-0 leading-tight">
                {!isMobileCompact && (
                  <p className="text-[11px] font-medium text-muted-foreground">Số dư tài khoản</p>
                )}
                {user ? (
                  <p
                    className={`truncate font-bold text-foreground transition-all duration-200 ${
                      isMobileCompact ? "text-xs" : "text-sm"
                    }`}
                  >
                    {isMobileCompact && (
                      <span className="font-normal text-muted-foreground mr-1">Số dư:</span>
                    )}
                    <span className="text-primary font-mono">
                      {(balance ?? 0).toLocaleString("vi-VN")}đ
                    </span>
                  </p>
                ) : (
                  <p
                    className={`truncate font-semibold text-foreground transition-all duration-200 ${
                      isMobileCompact ? "text-xs" : "text-xs sm:text-sm"
                    }`}
                  >
                    {isMobileCompact ? "Chưa đăng nhập" : "Đăng nhập để xem số dư"}
                  </p>
                )}
              </div>
            </div>
            <a
              href={user ? "/nap-ngan-hang" : "/dang-nhap"}
              className={`shrink-0 rounded-lg bg-primary font-semibold text-primary-foreground transition-all duration-200 hover:opacity-90 ${
                isMobileCompact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
              }`}
            >
              {user ? "Nạp tiền" : "Đăng nhập"}
            </a>
          </div>
        </div>

        {/* Mobile search: cũng tự thu gọn khi cuộn xuống */}
        <form
          onSubmit={handleSearch}
          className={`md:hidden px-3 transition-all duration-200 ${
            isMobileCompact ? "pb-1.5" : "pb-2.5"
          }`}
        >
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm sản phẩm..."
              className={`w-full bg-muted/60 rounded-full pl-4 pr-10 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all duration-200 ${
                isMobileCompact ? "h-8" : "h-10"
              }`}
            />
            <button
              type="submit"
              aria-label="Tìm kiếm"
              className={`absolute right-1 rounded-full brand-gradient flex items-center justify-center transition-all duration-200 ${
                isMobileCompact ? "top-1 h-6 w-6" : "top-1 h-8 w-8"
              }`}
            >
              <Search className={isMobileCompact ? "w-3 h-3 text-white" : "w-3.5 h-3.5 text-white"} />
            </button>
          </div>
        </form>
      </div>

      {/* Bottom nav row */}
      <div
        className={`bg-background border-b border-border transition-all duration-200 ${
          !mobileOpen ? "hidden md:block" : "block"
        }`}
      >
        <div className="container mx-auto px-4 py-2.5 md:py-3 flex items-center justify-between gap-4 flex-wrap">
          <nav className={`${mobileOpen ? "flex flex-col w-full" : "hidden"} md:flex md:flex-row md:items-center gap-1`}>
            <NavPill icon={Home} label="Trang chủ" path="/" active={currentPath === "/"} />
            <div className="relative" ref={productRef} onMouseEnter={isTouch ? undefined : () => { clearHoverTimer(productTimer); setProductOpen(true); }} onMouseLeave={isTouch ? undefined : () => delayClose(productTimer, setProductOpen)}>
              <button
                onClick={() => setProductOpen(!productOpen)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all ${currentPath === "/" && new URLSearchParams(location.search).get("cat") === "all" ? "bg-primary/10 text-primary" : "text-foreground/80 hover:bg-primary/5 hover:text-primary"}`}
              >
                <LayoutGrid className="w-4 h-4" /> Sản phẩm
                <ChevronDown className={`w-3 h-3 transition-transform ${productOpen ? "rotate-180" : ""}`} />
              </button>
              {productOpen && (
                <div className="absolute top-full left-0 pt-2 z-50">
                  <div className="bg-card border border-border rounded-xl shadow-lg py-2 min-w-[260px] max-w-[320px] animate-fade-in">
                    <div className="px-3 pb-2 border-b border-border mb-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary">Danh mục sản phẩm</span>
                    </div>
                    {categories.length === 0 ? (
                      <div className="px-4 py-3 text-sm text-muted-foreground">Chưa có danh mục nào.</div>
                    ) : (
                      <div className="grid grid-cols-1 gap-0.5 max-h-[360px] overflow-y-auto">
                        {categories.map((cat) => (
                          <button
                            key={cat.id}
                            onClick={() => { navigate(`/danh-muc/${cat.slug}`); setProductOpen(false); }}
                            className="flex items-center gap-3 w-full px-3 py-2 text-sm text-foreground hover:bg-muted rounded-lg text-left"
                          >
                            {cat.image_url ? (
                              <img src={cat.image_url} alt={cat.name} className="w-7 h-7 object-contain rounded" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                            ) : (
                              <div className="w-7 h-7 rounded bg-primary/10 flex items-center justify-center"><Gamepad2 className="w-4 h-4 text-primary" /></div>
                            )}
                            <span className="font-medium truncate">{cat.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="border-t border-border mt-1 pt-1">
                      <button
                        onClick={() => { navigate("/"); setProductOpen(false); }}
                        className="flex items-center gap-2 w-full px-3 py-2 text-sm font-semibold text-primary hover:bg-muted rounded-lg"
                      >
                        <LayoutGrid className="w-4 h-4" /> Xem tất cả sản phẩm
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="relative" ref={topupRef} onMouseEnter={isTouch ? undefined : () => { clearHoverTimer(topupTimer); setTopupOpen(true); }} onMouseLeave={isTouch ? undefined : () => delayClose(topupTimer, setTopupOpen)}>
              <button
                onClick={() => setTopupOpen(!topupOpen)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all ${isTopupActive ? "bg-primary/10 text-primary" : "text-foreground/80 hover:bg-primary/5 hover:text-primary"}`}
              >
                <CreditCard className="w-4 h-4" /> Nạp tiền
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gradient-to-r from-orange-500 to-red-500 text-white leading-none">HOT</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${topupOpen ? "rotate-180" : ""}`} />
              </button>
              {topupOpen && (
                <div className="absolute top-full left-0 pt-2 z-50">
                  <div className="bg-card border border-border rounded-xl shadow-lg py-1 min-w-[200px]">
                    <button onClick={() => { navigate("/nap-ngan-hang"); setTopupOpen(false); }} className="flex items-center gap-2 w-full px-4 py-2.5 text-sm hover:bg-muted">
                      <CreditCard className="w-4 h-4 text-primary" /> Ngân hàng
                    </button>
                    <button onClick={() => { navigate("/nap-the"); setTopupOpen(false); }} className="flex items-center gap-2 w-full px-4 py-2.5 text-sm hover:bg-muted">
                      <CreditCard className="w-4 h-4 text-primary" /> Thẻ cào
                    </button>
                  </div>
                </div>
              )}
            </div>
            <NavPill icon={Package} label="Đơn hàng" path="/lich-su-mua" active={currentPath.startsWith("/lich-su")} />
            <NavPill icon={Newspaper} label="Blogs" path="/faq" active={currentPath === "/faq"} />
            <NavPill icon={FileText} label="Quy định" path="/quy-dinh-nap-the" active={currentPath.startsWith("/quy-dinh")} />
          </nav>

          <div className="hidden lg:flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-full brand-gradient flex items-center justify-center text-white shadow-md">
                <Phone className="w-5 h-5" />
              </div>
              <div className="leading-tight">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Hotline 24/7</div>
                <div className="text-sm font-bold text-foreground">{hotline}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-full brand-gradient flex items-center justify-center text-white shadow-md">
                <Mail className="w-5 h-5" />
              </div>
              <div className="leading-tight">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Email</div>
                <div className="text-sm font-bold text-foreground">{email}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
