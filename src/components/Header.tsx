import { Search, ShoppingCart, Heart, MessageCircle, ChevronDown, LogOut, User, Shield, Globe, Coins, Package, CreditCard, Newspaper, Home, Phone, Mail, LayoutGrid, Menu, X, FileText, Gamepad2, Gift, History } from "lucide-react";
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
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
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
    if (searchQuery.trim()) {
      navigate(`/?search=${encodeURIComponent(searchQuery.trim())}`);
      setMobileSearchOpen(false);
    }
  };

  const goMobile = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const displayName = profileDisplayName || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";
  const isTopupActive = ["/nap-tien", "/nap-the", "/nap-ngan-hang"].some(p => currentPath.startsWith(p));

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
    <>
      <header className="sticky top-0 z-50 bg-background shadow-sm transition-all duration-200">
        {/* Top blue gradient bar */}
        <div className="brand-gradient text-white">
          <div className={`container mx-auto px-3 sm:px-4 flex items-center justify-between transition-all duration-200 ${isScrolled ? "h-8 md:h-11" : "h-9 md:h-11"}`}>
            <nav className="hidden sm:flex items-center gap-1 sm:gap-2 text-sm font-medium">
              <a href="/quy-dinh-nap-the" className="px-3 py-1.5 hover:bg-white/15 rounded-md transition-colors">Chính sách</a>
              <a href="/faq" className="px-3 py-1.5 hover:bg-white/15 rounded-md transition-colors">FAQ</a>
              <a href="/faq" className="px-3 py-1.5 hover:bg-white/15 rounded-md transition-colors">Liên Hệ</a>
            </nav>
            <div className="flex items-center gap-1.5 sm:gap-2 mx-auto sm:mx-0">
              <button className="flex items-center gap-1 px-2 sm:px-3 h-7 md:h-8 rounded-full bg-white/15 hover:bg-white/25 text-xs md:text-sm font-medium transition-colors">
                <Globe className="w-3.5 h-3.5" /> Vietnamese <ChevronDown className="w-3 h-3" />
              </button>
              <button className="flex items-center gap-1 px-2 sm:px-3 h-7 md:h-8 rounded-full bg-white/15 hover:bg-white/25 text-xs md:text-sm font-medium transition-colors">
                <Coins className="w-3.5 h-3.5" /> VND <ChevronDown className="w-3 h-3" />
              </button>
              <div className="[&_button]:!bg-white/15 [&_button:hover]:!bg-white/25 [&_button]:!text-white [&_button]:!border-0 [&_button]:!rounded-full [&_button]:!h-7 [&_button]:!w-7 md:[&_button]:!h-8 md:[&_button]:!w-8">
                <ThemeToggle />
              </div>
            </div>
          </div>
        </div>

        {/* Mobile header: 3 gạch trái - Logo giữa - Tìm kiếm phải */}
        <div className="md:hidden bg-background border-b border-border/60">
          <div className={`px-3 flex items-center justify-between transition-all duration-200 ${isScrolled ? "h-12" : "h-14"}`}>
            <button
              type="button"
              aria-label="Mở menu"
              onClick={() => setMobileOpen(true)}
              className="h-9 w-9 rounded-full border border-border bg-card hover:bg-muted flex items-center justify-center text-foreground transition-colors"
            >
              <Menu className="w-4 h-4" />
            </button>

            <a href="/" className="flex items-center justify-center shrink-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="ShopKietZ"
                  className={`rounded-xl object-cover transition-all duration-200 ${isScrolled ? "h-8 w-8" : "h-10 w-10"}`}
                  onError={() => setLogoUrl(null)}
                />
              ) : (
                <span className="font-display text-lg font-extrabold tracking-wide text-primary">
                  ShopKietZ
                </span>
              )}
            </a>

            <button
              type="button"
              aria-label="Tìm kiếm"
              onClick={() => setMobileSearchOpen((prev) => !prev)}
              className="h-9 w-9 rounded-full border border-border bg-card hover:bg-muted flex items-center justify-center text-foreground transition-colors"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
          </div>

          {mobileSearchOpen && (
            <form onSubmit={handleSearch} className="px-3 pb-2.5">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm sản phẩm..."
                  autoFocus
                  className="w-full h-9 bg-muted/70 rounded-full pl-4 pr-10 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <button
                  type="submit"
                  aria-label="Gửi tìm kiếm"
                  className="absolute right-1 top-1 h-7 w-7 rounded-full brand-gradient flex items-center justify-center"
                >
                  <Search className="w-3.5 h-3.5 text-white" />
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Desktop middle row */}
        <div className="hidden md:block bg-background border-b border-border/50">
          <div className="container mx-auto px-4 py-4 flex items-center gap-4">
            <a href="/" className="shrink-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="h-16 w-16 rounded-xl object-cover shadow-md"
                  onError={() => setLogoUrl(null)}
                />
              ) : (
                <div className="h-16 w-16 rounded-xl brand-gradient flex items-center justify-center text-white font-display text-xl shadow-md">SK</div>
              )}
            </a>

            <form onSubmit={handleSearch} className="flex-1">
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

            <div className="flex items-center gap-2 ml-auto">
              <button onClick={() => navigate("/lich-su-mua")} title="Đơn hàng" className="h-11 w-11 rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center transition-colors">
                <ShoppingCart className="w-5 h-5 text-foreground/70" />
              </button>
              <button onClick={() => navigate("/trang-ca-nhan")} title="Yêu thích" className="h-11 w-11 rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center transition-colors">
                <Heart className="w-5 h-5 text-foreground/70" />
              </button>
              <a href="https://discord.gg/shopkietz" target="_blank" rel="noopener" title="Hỗ trợ" className="h-11 w-11 rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center transition-colors">
                <MessageCircle className="w-5 h-5 text-foreground/70" />
              </a>

              {user ? (
                <div className="relative" ref={userMenuRef} onMouseEnter={isTouch ? undefined : () => { clearHoverTimer(userMenuTimer); setUserMenuOpen(true); }} onMouseLeave={isTouch ? undefined : () => delayClose(userMenuTimer, setUserMenuOpen)}>
                  <button onClick={() => setUserMenuOpen(!userMenuOpen)} className="flex items-center gap-2.5 pl-1.5 pr-3 h-11 rounded-full border border-border bg-card hover:bg-muted transition-colors">
                    {!avatarFailed && avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                        onError={() => setAvatarFailed(true)}
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full brand-gradient flex items-center justify-center text-white text-sm font-bold shrink-0">
                        {displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="flex flex-col items-start leading-tight">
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
                <a href="/dang-nhap" className="flex items-center gap-2 px-4 h-11 brand-gradient rounded-xl font-semibold text-sm text-white hover:opacity-90 shadow-md">
                  <User className="w-4 h-4" /><span>Đăng nhập</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Desktop bottom nav row */}
        <div className="hidden md:block bg-background border-b border-border">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
            <nav className="flex items-center gap-1">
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

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[9999] md:hidden isolate">
          <div
            className="fixed inset-0 z-[9999] bg-black/55"
            onClick={() => setMobileOpen(false)}
          />

          <aside className="fixed top-0 left-0 bottom-0 z-[10000] w-[82vw] max-w-[330px] bg-card text-foreground shadow-2xl border-r border-border flex flex-col overflow-y-auto">
            {/* Top brand + nút đóng X */}
            <div className="px-4 py-3.5 border-b border-border flex items-center justify-between bg-card sticky top-0 z-10">
              <button
                type="button"
                onClick={() => goMobile("/")}
                className="flex items-center gap-2 text-left"
              >
                {logoUrl ? (
                  <img src={logoUrl} alt="ShopKietZ" className="w-8 h-8 rounded-lg object-cover" />
                ) : (
                  <div className="w-8 h-8 rounded-lg brand-gradient flex items-center justify-center text-white font-display text-sm font-bold">
                    SK
                  </div>
                )}
                <span className="font-display text-base font-extrabold text-primary">ShopKietZ</span>
              </button>

              <button
                type="button"
                aria-label="Đóng menu"
                onClick={() => setMobileOpen(false)}
                className="w-8 h-8 rounded-full border border-border bg-background hover:bg-muted flex items-center justify-center text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Khối user + số dư */}
            <div className="p-4 border-b border-border space-y-3 bg-card">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => goMobile("/trang-ca-nhan")}
                    className="w-full py-2.5 px-4 rounded-xl brand-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm"
                  >
                    <User className="w-4 h-4" />
                    <span className="truncate">{displayName}</span>
                  </button>
                  <div className="text-center text-sm font-semibold text-foreground">
                    Số dư của tôi:{" "}
                    <span className="font-mono font-extrabold text-primary">
                      {(balance ?? 0).toLocaleString("vi-VN")}đ
                    </span>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => goMobile("/dang-nhap")}
                  className="w-full py-2.5 px-4 rounded-xl brand-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm"
                >
                  <User className="w-4 h-4" />
                  <span>Đăng nhập / Đăng ký</span>
                </button>
              )}
            </div>

            {/* Danh sách mục điều hướng */}
            <div className="flex-1 px-2 py-2 space-y-0.5 text-sm font-semibold bg-card">
              <button
                type="button"
                onClick={() => goMobile("/")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left"
              >
                <Home className="w-4 h-4 text-muted-foreground" />
                <span>Trang chủ</span>
              </button>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileCatOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-muted text-left"
                >
                  <span className="flex items-center gap-3">
                    <ShoppingCart className="w-4 h-4 text-muted-foreground" />
                    <span>Sản phẩm</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${mobileCatOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileCatOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-primary font-semibold hover:bg-muted"
                    >
                      Tất cả sản phẩm
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => goMobile(`/danh-muc/${cat.slug}`)}
                        className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs text-foreground hover:bg-muted truncate"
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileTopupOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-muted text-left"
                >
                  <span className="flex items-center gap-3">
                    <CreditCard className="w-4 h-4 text-muted-foreground" />
                    <span>Nạp tiền</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${mobileTopupOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileTopupOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/nap-ngan-hang")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      Ngân hàng (Auto)
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/nap-the")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      Thẻ cào
                    </button>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-muted text-left"
                >
                  <span className="flex items-center gap-3">
                    <History className="w-4 h-4 text-muted-foreground" />
                    <span>Lịch sử</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${mobileHistoryOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileHistoryOpen && (
                  <div className="pl-10 pr-2 py-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => goMobile("/lich-su-mua")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      Đơn hàng đã mua
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/lich-su-nap")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      Lịch sử nạp tiền
                    </button>
                    <button
                      type="button"
                      onClick={() => goMobile("/bien-dong-so-du")}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg text-xs hover:bg-muted"
                    >
                      Biến động số dư
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => goMobile("/gioi-thieu")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left"
              >
                <Gift className="w-4 h-4 text-primary" />
                <span>Giới thiệu (8% nạp)</span>
              </button>

              <button
                type="button"
                onClick={() => goMobile("/faq")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left"
              >
                <Newspaper className="w-4 h-4 text-muted-foreground" />
                <span>Blogs</span>
              </button>

              <button
                type="button"
                onClick={() => goMobile("/quy-dinh-nap-the")}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left"
              >
                <FileText className="w-4 h-4 text-muted-foreground" />
                <span>Quy định</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => goMobile("/admin")}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left text-primary"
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
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl hover:bg-destructive/10 text-left text-destructive"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Đăng xuất</span>
                </button>
              )}
            </div>

            {/* Footer liên hệ trong drawer */}
            <div className="p-4 border-t border-border bg-card space-y-2 text-xs">
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-primary shrink-0" />
                <span className="font-bold text-foreground">{hotline}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-primary shrink-0" />
                <span className="font-medium text-muted-foreground truncate">{email}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};

export default Header;
