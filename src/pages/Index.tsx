import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Coins,
  Moon,
  Sun,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Flame,
  User,
  LogOut,
  History,
  ShieldCheck,
  X,
  PackageX,
  Sparkles,
  CreditCard,
  Copy,
  Check,
  Eye,
  ShoppingBag,
} from "lucide-react";

interface Category {
  id: string;
  name: string;
  slug: string;
  image_url: string | null;
  sort_order: number | null;
}

interface Product {
  id: string;
  name: string;
  price: number;
  original_price: number | null;
  discount_percent: number | null;
  sold_count: number | null;
  stock: number | null;
  description: string | null;
  category: string | null;
  category_id: string | null;
  image_url: string | null;
  product_type: string | null;
  account_availability: string | null;
  status: string | null;
  is_active: boolean | null;
}

interface ProductAccount {
  id: string;
  product_id: string;
  account_code: string;
  preview_image: string | null;
  account_note: string | null;
  custom_price: number | null;
  status: string | null;
  is_sold: boolean | null;
}

interface Profile {
  id: string;
  display_name: string | null;
  username: string | null;
  email: string | null;
  balance: number | null;
  total_deposited: number | null;
}

interface RecentPurchase {
  display_name?: string;
  username?: string;
  product_name?: string;
  title?: string;
  price?: number;
  amount?: number;
}

const TELCOS = [
  { id: "Viettel", label: "Viettel", color: "text-red-600" },
  { id: "Vinaphone", label: "Vinaphone", color: "text-blue-600" },
  { id: "Mobifone", label: "Mobifone", color: "text-sky-600" },
  { id: "VNMobi", label: "VNMobi", color: "text-amber-600" },
  { id: "Zing", label: "Zing", color: "text-orange-600" },
];

const CARD_AMOUNTS = [
  10000, 20000, 30000, 50000, 100000, 200000, 300000, 500000, 1000000,
];

const ACCOUNTS_PER_PAGE = 8;

export default function Index() {
  const navigate = useNavigate();

  // Auth & Profile
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // Store Data
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [shopSettings, setShopSettings] = useState<Record<string, string>>({});
  const [recentPurchases, setRecentPurchases] = useState<RecentPurchase[]>([]);
  const [loading, setLoading] = useState(true);

  // Nạp thẻ state
  const [telco, setTelco] = useState("Viettel");
  const [cardAmount, setCardAmount] = useState("");
  const [cardPin, setCardPin] = useState("");
  const [cardSerial, setCardSerial] = useState("");
  const [submittingCard, setSubmittingCard] = useState(false);

  // Modal chuyển khoản nhanh
  const [showBankModal, setShowBankModal] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Product & Account Detail Modal
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [productAccounts, setProductAccounts] = useState<ProductAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [accountPage, setAccountPage] = useState(1);
  const [previewAccount, setPreviewAccount] = useState<ProductAccount | null>(null);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  useEffect(() => {
    fetchAllData();
    initAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          setUser(session.user);
          fetchProfile(session.user.id);
        } else {
          setUser(null);
          setProfile(null);
        }
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const initAuth = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      setUser(user);
      fetchProfile(user.id);
    }
  };

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, username, email, balance, total_deposited")
      .eq("id", userId)
      .single();
    if (data) setProfile(data as Profile);
  };

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [catRes, prodRes, setRes, recentRes] = await Promise.all([
        supabase
          .from("categories")
          .select("id, name, slug, image_url, sort_order")
          .order("sort_order", { ascending: true }),
        supabase
          .from("products")
          .select(
            "id, name, price, original_price, discount_percent, sold_count, stock, description, category, category_id, image_url, product_type, account_availability, status, is_active"
          )
          .eq("is_active", true)
          .order("id", { ascending: false }),
        supabase.from("shop_settings").select("key, value"),
        supabase.rpc("get_recent_purchases"),
      ]);

      if (catRes.data) setCategories(catRes.data as Category[]);
      if (prodRes.data) setProducts(prodRes.data as Product[]);
      if (setRes.data) {
        const map: Record<string, string> = {};
        setRes.data.forEach((row: { key: string; value: string }) => {
          map[row.key] = row.value;
        });
        setShopSettings(map);
      }
      if (recentRes.data && Array.isArray(recentRes.data)) {
        setRecentPurchases(recentRes.data as RecentPurchase[]);
      }
    } catch (error) {
      console.error("Lỗi tải dữ liệu trang chủ:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setShowUserMenu(false);
    toast.success("Đã đăng xuất!");
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    toast.success(`Đã sao chép ${label}`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleCardDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Vui lòng đăng nhập trước khi nạp thẻ!");
      navigate("/auth");
      return;
    }
    if (!cardAmount) {
      toast.error("Vui lòng chọn mệnh giá thẻ!");
      return;
    }
    if (!cardPin.trim() || !cardSerial.trim()) {
      toast.error("Vui lòng nhập đầy đủ Mã thẻ và Số seri!");
      return;
    }

    setSubmittingCard(true);
    try {
      const { error } = await (supabase as any).from("card_deposits").insert({
        user_id: user.id,
        telco,
        amount: Number(cardAmount),
        pin: cardPin.trim(),
        serial: cardSerial.trim(),
        status: "pending",
      });

      if (error) throw error;
      toast.success("Đã gửi thẻ lên hệ thống! Vui lòng chờ 1-3 phút.");
      setCardPin("");
      setCardSerial("");
    } catch (err: any) {
      toast.error(err?.message || "Gửi thẻ thất bại, vui lòng thử lại sau.");
    } finally {
      setSubmittingCard(false);
    }
  };

  const openProductDetail = async (product: Product) => {
    setActiveProduct(product);
    setAccountPage(1);
    setLoadingAccounts(true);
    setProductAccounts([]);
    try {
      const { data } = await supabase
        .from("product_accounts")
        .select(
          "id, product_id, account_code, preview_image, account_note, custom_price, status, is_sold"
        )
        .eq("product_id", product.id)
        .eq("is_sold", false)
        .order("account_code", { ascending: true });

      if (data) {
        setProductAccounts(data as ProductAccount[]);
      }
    } catch (err) {
      console.error("Lỗi tải danh sách acc:", err);
    } finally {
      setLoadingAccounts(false);
    }
  };

  const handleBuyAccount = async (product: Product, acc?: ProductAccount) => {
    if (!user) {
      toast.error("Vui lòng đăng nhập để mua hàng!");
      navigate("/auth");
      return;
    }

    const finalPrice = acc?.custom_price ?? product.price;
    const currentBalance = profile?.balance ?? 0;

    if (currentBalance < finalPrice) {
      toast.error(
        `Số dư không đủ (${currentBalance.toLocaleString("vi-VN")}đ). Vui lòng nạp thêm!`
      );
      return;
    }

    const targetId = acc ? acc.id : product.id;
    setBuyingId(targetId);
    try {
      if (acc) {
        const { error: accErr } = await supabase
          .from("product_accounts")
          .update({ is_sold: true, status: "sold" })
          .eq("id", acc.id)
          .eq("is_sold", false);
        if (accErr) throw accErr;
      }

      const { error: balErr } = await supabase
        .from("profiles")
        .update({ balance: currentBalance - finalPrice })
        .eq("id", user.id);
      if (balErr) throw balErr;

      await fetchProfile(user.id);
      if (acc) {
        setProductAccounts((prev) => prev.filter((item) => item.id !== acc.id));
      }
      toast.success(
        acc
          ? `Múc thành công Acc #${acc.account_code}! Kiểm tra tại Lịch sử mua.`
          : `Đặt mua thành công ${product.name}!`
      );
    } catch (err: any) {
      toast.error(err?.message || "Giao dịch thất bại, vui lòng thử lại.");
    } finally {
      setBuyingId(null);
    }
  };

  const formatMoney = (val: number | null | undefined) =>
    `${(val ?? 0).toLocaleString("vi-VN")}đ`;

  // Sản phẩm Săn Sale (có giảm giá hoặc nổi bật)
  const saleProducts = products.filter(
    (p) => (p.discount_percent ?? 0) > 0 || (p.original_price ?? 0) > p.price
  );
  const displaySaleProducts =
    saleProducts.length > 0 ? saleProducts.slice(0, 5) : products.slice(0, 5);

  // Lọc sản phẩm theo danh mục đang chọn
  const filteredProducts =
    selectedCategory === "all"
      ? products
      : products.filter(
          (p) =>
            p.category_id === selectedCategory || p.category === selectedCategory
        );

  // Phân trang danh sách mã số acc trong modal
  const totalAccountPages = Math.max(
    1,
    Math.ceil(productAccounts.length / ACCOUNTS_PER_PAGE)
  );
  const paginatedAccounts = productAccounts.slice(
    (accountPage - 1) * ACCOUNTS_PER_PAGE,
    accountPage * ACCOUNTS_PER_PAGE
  );

  const heroBannerImg =
    shopSettings.hero_banner ||
    shopSettings.banner_url ||
    "https://images.unsplash.com/photo-1614680376593-902f74cf0d41?q=80&w=1400&auto=format&fit=crop";

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-[#F8F9FA] text-slate-800"
      } font-sans antialiased pb-14`}
    >
      {/* 1. HEADER TINH GỌN GIỐNG MẪU */}
      <header
        className={`sticky top-0 z-40 border-b shadow-sm transition-colors ${
          darkMode
            ? "bg-slate-900 border-slate-800"
            : "bg-white border-slate-100"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          {/* Logo thương hiệu bên trái */}
          <Link
            to="/"
            onClick={() => setSelectedCategory("all")}
            className="flex items-center gap-2.5 group"
          >
            <div className="relative flex items-center">
              <div className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FF512F] via-[#F97316] to-[#E11D48] shadow-md shadow-orange-500/20 flex items-center gap-1.5 border border-amber-300/60">
                <Flame className="w-5 h-5 text-amber-200 fill-amber-200" />
                <span className="font-black text-base sm:text-lg tracking-tight text-white drop-shadow">
                  SHOPKIETZ.COM
                </span>
              </div>
            </div>
          </Link>

          {/* Cụm Nạp tiền + Darkmode + User bên phải */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              to="/nap-tien"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#F43F5E] hover:from-[#DB2777] hover:to-[#E11D48] text-white text-xs sm:text-sm font-bold shadow-sm transition-all active:scale-95"
            >
              <Coins className="w-4 h-4" />
              <span>Nạp tiền</span>
            </Link>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              title="Đổi giao diện Sáng / Tối"
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition ${
                darkMode
                  ? "border-slate-700 bg-slate-800 text-amber-400 hover:bg-slate-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {darkMode ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-slate-100/80 dark:hover:bg-slate-800 transition"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#FF512F] to-[#F97316] p-0.5 shadow-sm">
                    <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center font-bold text-xs text-[#EA580C]">
                      {(
                        profile?.display_name ||
                        profile?.username ||
                        user.email ||
                        "U"
                      )
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                  </div>
                  <div className="hidden sm:flex flex-col items-start text-left leading-tight">
                    <span className="text-xs font-bold max-w-[110px] truncate">
                      {profile?.display_name ||
                        profile?.username ||
                        user.email?.split("@")[0]}
                    </span>
                    <span className="text-[11px] font-bold text-[#DC2626]">
                      {formatMoney(profile?.balance)}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showUserMenu && (
                  <div
                    className={`absolute right-0 mt-2 w-56 rounded-2xl shadow-xl border p-2 z-50 ${
                      darkMode
                        ? "bg-slate-900 border-slate-800"
                        : "bg-white border-slate-100"
                    }`}
                  >
                    <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                      <p className="text-xs font-bold truncate">
                        {profile?.display_name || user.email}
                      </p>
                      <p className="text-xs text-[#DC2626] font-extrabold mt-0.5">
                        Số dư: {formatMoney(profile?.balance)}
                      </p>
                    </div>
                    <Link
                      to="/lich-su-mua"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-orange-50 hover:text-[#EA580C] dark:hover:bg-slate-800 transition"
                    >
                      <History className="w-4 h-4 text-[#F97316]" />
                      Lịch sử mua nick
                    </Link>
                    <Link
                      to="/lich-su-nap"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-orange-50 hover:text-[#EA580C] dark:hover:bg-slate-800 transition"
                    >
                      <CreditCard className="w-4 h-4 text-[#F97316]" />
                      Lịch sử nạp tiền
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition mt-1"
                    >
                      <LogOut className="w-4 h-4" />
                      Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-[#EA580C] hover:bg-orange-100 text-xs sm:text-sm font-bold transition"
              >
                <User className="w-4 h-4" />
                <span>Đăng nhập</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION 2 CỘT (BANNER TRÁI + KHUNG NẠP THẺ PHẢI) */}
      <main className="max-w-7xl mx-auto px-4 pt-5 space-y-5">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Cột trái: Banner lớn bo góc */}
          <div className="lg:col-span-8 flex flex-col">
            <div
              className={`rounded-2xl overflow-hidden shadow-sm border flex-1 flex flex-col ${
                darkMode
                  ? "bg-slate-900 border-slate-800"
                  : "bg-white border-slate-100"
              }`}
            >
              <div className="relative w-full h-[230px] sm:h-[300px] lg:h-[325px] overflow-hidden bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400">
                <img
                  src={heroBannerImg}
                  alt="ShopKietZ Banner"
                  className="w-full h-full object-cover object-center"
                />
                {/* Lớp phủ chữ nổi nếu dùng ảnh mặc định */}
                {!shopSettings.hero_banner && !shopSettings.banner_url && (
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent flex flex-col items-center justify-center text-center p-4">
                    <span className="px-3 py-1 rounded-full bg-amber-400/95 text-red-900 font-extrabold text-[11px] sm:text-xs uppercase tracking-wider shadow mb-2">
                      SHOP ROBLOX - UY TÍN SỐ 1 VN
                    </span>
                    <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white drop-shadow-[0_4px_12px_rgba(220,38,38,0.85)]">
                      SHOPKIETZ.COM
                    </h1>
                    <p className="text-xs sm:text-sm text-orange-100 font-medium mt-2 max-w-md">
                      {shopSettings.shop_description ||
                        "Hệ thống bán Acc Roblox & Cày Thuê tự động 24/7 - Bảo hành uy tín"}
                    </p>
                  </div>
                )}
              </div>
              {/* Dải trắng chân banner giống layout mẫu */}
              <div
                className={`h-9 px-4 flex items-center justify-between text-xs ${
                  darkMode
                    ? "bg-slate-900 text-slate-400"
                    : "bg-white text-slate-500"
                }`}
              >
                <span className="font-semibold text-[#EA580C] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Giao dịch tự động 24/7 • Bảo hành 100%
                </span>
                <span className="hidden sm:inline text-slate-400">
                  dichvuroblox4.store
                </span>
              </div>
            </div>
          </div>

          {/* Cột phải: Khung Nạp Thẻ Cào & Chuyển Khoản */}
          <div className="lg:col-span-4">
            <div
              className={`h-full rounded-2xl p-4 sm:p-5 shadow-sm border flex flex-col justify-between ${
                darkMode
                  ? "bg-slate-900 border-slate-800"
                  : "bg-white border-slate-100"
              }`}
            >
              <div>
                {/* Header Nạp thẻ cào */}
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide">
                    NẠP THẺ CÀO
                  </h2>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[11px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Tự động 1-3 phút
                  </span>
                </div>

                {/* Chọn nhà mạng */}
                <div className="grid grid-cols-5 gap-1.5 mb-3">
                  {TELCOS.map((item) => {
                    const active = telco === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTelco(item.id)}
                        className={`py-2 px-1 rounded-lg border text-[11px] font-extrabold transition flex items-center justify-center ${
                          active
                            ? "border-[#FF512F] bg-orange-50/70 shadow-sm ring-1 ring-[#FF512F]/40"
                            : darkMode
                            ? "border-slate-700 bg-slate-800 hover:border-slate-600"
                            : "border-slate-200 bg-white hover:border-orange-200"
                        } ${item.color}`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* Form nhập thẻ */}
                <form onSubmit={handleCardDeposit} className="space-y-2.5">
                  <div className="relative">
                    <select
                      value={cardAmount}
                      onChange={(e) => setCardAmount(e.target.value)}
                      className={`w-full appearance-none rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#FF512F] ${
                        darkMode
                          ? "bg-slate-800 border-slate-700 text-slate-100"
                          : "bg-white border-slate-200 text-slate-700"
                      }`}
                    >
                      <option value="">Chọn mệnh giá (sai mất thẻ)</option>
                      {CARD_AMOUNTS.map((amt) => (
                        <option key={amt} value={amt}>
                          {amt.toLocaleString("vi-VN")}đ (Nhận{" "}
                          {amt.toLocaleString("vi-VN")}đ)
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Mã thẻ"
                      value={cardPin}
                      onChange={(e) => setCardPin(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#FF512F] ${
                        darkMode
                          ? "bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500"
                          : "bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="Số seri"
                      value={cardSerial}
                      onChange={(e) => setCardSerial(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#FF512F] ${
                        darkMode
                          ? "bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500"
                          : "bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
                      }`}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingCard}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] hover:opacity-95 text-white font-bold text-xs sm:text-sm shadow-sm shadow-orange-500/20 transition active:scale-[0.99] disabled:opacity-60"
                  >
                    {submittingCard ? "Đang gửi thẻ..." : "Nạp thẻ ngay"}
                  </button>
                </form>
              </div>

              {/* Khu vực Chuyển Khoản */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide">
                    CHUYỂN KHOẢN
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Cộng tiền tự động
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowBankModal(true)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border transition ${
                    darkMode
                      ? "border-slate-800 bg-slate-800/70 hover:border-orange-500/40"
                      : "border-slate-100 bg-slate-50/70 hover:border-orange-200 hover:bg-orange-50/40"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-black text-[11px] tracking-tight">
                      MB
                    </span>
                    <span className="text-xs font-bold">
                      Ngân Hàng / QR Auto 24/7
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 3. THANH CHẠY GIAO DỊCH MỚI (NẰM NGANG GIỮA HERO & SĂN SALE) */}
        <section
          className={`rounded-xl border px-3.5 py-2 shadow-sm flex items-center gap-3 overflow-hidden ${
            darkMode
              ? "bg-slate-900 border-slate-800"
              : "bg-white border-slate-100"
          }`}
        >
          <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-[11px] font-extrabold uppercase">
            <Sparkles className="w-3 h-3" />
            Giao dịch mới
          </span>

          <div className="overflow-hidden whitespace-nowrap flex-1 text-xs">
            <div className="inline-flex items-center gap-8 animate-marquee">
              {(recentPurchases.length > 0
                ? recentPurchases
                : [
                    {
                      display_name: "Kiet***",
                      product_name: "Acc #82118 Tộc V4 Full Gear",
                      price: 200000,
                    },
                    {
                      display_name: "Hoang***",
                      product_name: "Acc #82120 100% Trái Lôi",
                      price: 50000,
                    },
                    {
                      display_name: "Tuan***",
                      product_name: "Acc #82121 Túi Mù 199K",
                      price: 199000,
                    },
                  ]
              ).map((item, idx) => {
                const buyer =
                  item.display_name || item.username || "Khách hàng";
                const title = item.product_name || item.title || "Tài khoản VIP";
                const money = item.price ?? item.amount ?? 0;
                return (
                  <span key={idx} className="inline-flex items-center gap-1.5">
                    <strong className="text-[#EA580C]">{buyer}</strong>
                    <span className="text-slate-500">vừa mua</span>
                    <strong className="font-semibold">{title}</strong>
                    <span className="text-[#DC2626] font-bold">
                      ({formatMoney(money)})
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. BANNER SĂN SALE GIẢM GIÁ NHA ANH EM + SẢN PHẨM SALE */}
        <section className="rounded-2xl overflow-hidden shadow-sm border border-pink-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          {/* Header Banner Gradient Vàng Cam -> Hồng Đỏ giống hệt mẫu */}
          <div className="relative bg-gradient-to-r from-[#FBBF24] via-[#F97316] to-[#EC4899] px-5 py-4 overflow-hidden">
            {/* Họa tiết ánh sáng chéo */}
            <div className="absolute right-0 top-0 bottom-0 w-1/2 bg-gradient-to-l from-[#E11D48]/80 to-transparent skew-x-[-20deg] translate-x-10 pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center gap-2 text-white font-extrabold italic text-base sm:text-xl drop-shadow-sm mb-3">
                <Flame className="w-5 h-5 text-yellow-200 fill-yellow-200 shrink-0" />
                <span>Săn Sale Giảm Giá Nha Anh Em</span>
              </div>

              {/* Khung giờ trắng bo góc 00:00 - 23:59 */}
              <div className="inline-flex flex-col items-center justify-center bg-white rounded-xl px-6 py-2 shadow-md">
                <span className="text-[#DC2626] font-black text-base sm:text-lg tracking-tight leading-tight">
                  00:00 - 23:59
                </span>
                <span className="text-slate-600 text-[11px] font-semibold">
                  Đang diễn ra
                </span>
              </div>
            </div>
          </div>

          {/* Lưới sản phẩm Săn Sale viền hồng/đỏ */}
          <div className="p-4">
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="h-56 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                  />
                ))}
              </div>
            ) : displaySaleProducts.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">
                Hiện chưa có sản phẩm khuyến mãi nào.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                {displaySaleProducts.map((product) => (
                  <div
                    key={product.id}
                    onClick={() => openProductDetail(product)}
                    className={`group cursor-pointer rounded-xl border-2 border-[#F43F5E]/80 hover:border-[#FF512F] overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${
                      darkMode ? "bg-slate-900" : "bg-white"
                    }`}
                  >
                    <div className="relative aspect-square overflow-hidden bg-slate-100">
                      <img
                        src={
                          product.image_url ||
                          "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=600&auto=format&fit=crop"
                        }
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {(product.discount_percent ?? 0) > 0 && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#DC2626] text-white text-[10px] font-black shadow">
                          -{product.discount_percent}%
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="text-xs font-bold line-clamp-1 mb-1 group-hover:text-[#EA580C] transition">
                        {product.name}
                      </p>
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-extrabold text-[#DC2626]">
                          Giá Bán: {formatMoney(product.price)}
                        </span>
                        {product.original_price &&
                          product.original_price > product.price && (
                            <span className="text-[10px] text-slate-400 line-through">
                              {formatMoney(product.original_price)}
                            </span>
                          )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 5. DANH MỤC GAME & DỊCH VỤ (Hiệu ứng nổi + viền sáng nhấp nháy Đỏ -> Cam nhạt khi hover) */}
        <section className="space-y-3 pt-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#FF512F] to-[#F97316]" />
              <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-tight">
                Danh Mục Game & Dịch Vụ
              </h2>
            </div>

            {selectedCategory !== "all" && (
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className="text-xs font-bold text-[#EA580C] hover:underline"
              >
                ← Xem tất cả danh mục
              </button>
            )}
          </div>

          {categories.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {categories.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setSelectedCategory(isSelected ? "all" : cat.id)
                    }
                    className={`category-glow-card group text-left rounded-2xl overflow-hidden border-2 transition-all duration-300 hover:-translate-y-1.5 ${
                      isSelected
                        ? "border-[#FF512F] shadow-lg shadow-orange-500/20"
                        : darkMode
                        ? "bg-slate-900 border-slate-800"
                        : "bg-white border-slate-100"
                    }`}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
                      <img
                        src={
                          cat.image_url ||
                          "https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?q=80&w=600&auto=format&fit=crop"
                        }
                        alt={cat.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3">
                      <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-tight group-hover:text-[#EA580C] transition line-clamp-1">
                        {cat.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Nhấn để xem chi tiết →
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 6. DANH SÁCH TÀI KHOẢN / SẢN PHẨM THEO DANH MỤC */}
        <section className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#FF512F] to-[#F97316]" />
              <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-tight">
                {selectedCategory === "all"
                  ? "Tất Cả Tài Khoản & Dịch Vụ"
                  : `Danh mục: ${
                      categories.find((c) => c.id === selectedCategory)?.name ||
                      "Đang chọn"
                    }`}
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              {filteredProducts.length} mục
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, idx) => (
                <div
                  key={idx}
                  className="h-64 rounded-2xl bg-white dark:bg-slate-900 animate-pulse border border-slate-100 dark:border-slate-800"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            /* Màn hình thông báo Đang hết hàng khi danh mục trống */
            <div
              className={`rounded-2xl border p-10 text-center flex flex-col items-center justify-center shadow-sm ${
                darkMode
                  ? "bg-slate-900 border-slate-800"
                  : "bg-white border-slate-100"
              }`}
            >
              <div className="w-16 h-16 rounded-2xl bg-orange-50 text-[#EA580C] flex items-center justify-center mb-3">
                <PackageX className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
                Đang hết hàng
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mt-1">
                Danh mục này hiện đã bán hết tài khoản hoặc đang được Admin cập
                nhật thêm hàng mới. Bạn vui lòng quay lại sau nhé!
              </p>
              {selectedCategory !== "all" && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="mt-4 px-5 py-2 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-xs font-bold shadow-sm hover:opacity-95 transition"
                >
                  Xem danh mục khác
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  onClick={() => openProductDetail(product)}
                  className={`group cursor-pointer rounded-2xl overflow-hidden border transition-all duration-300 hover:-translate-y-1 hover:border-[#FF512F] hover:shadow-lg ${
                    darkMode
                      ? "bg-slate-900 border-slate-800"
                      : "bg-white border-slate-100 shadow-sm"
                  }`}
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                    <img
                      src={
                        product.image_url ||
                        "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=600&auto=format&fit=crop"
                      }
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {(product.discount_percent ?? 0) > 0 && (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-[11px] font-extrabold shadow">
                        Giảm {product.discount_percent}%
                      </span>
                    )}
                  </div>

                  <div className="p-3.5 space-y-2.5">
                    <h3 className="text-xs sm:text-sm font-extrabold line-clamp-2 min-h-[2.5rem] group-hover:text-[#EA580C] transition">
                      {product.name}
                    </h3>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Đã bán: {product.sold_count ?? 0}</span>
                      <span>Kho: {product.stock ?? "Sẵn hàng"}</span>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm sm:text-base font-black text-[#DC2626]">
                          {formatMoney(product.price)}
                        </p>
                        {product.original_price &&
                          product.original_price > product.price && (
                            <p className="text-[11px] text-slate-400 line-through">
                              {formatMoney(product.original_price)}
                            </p>
                          )}
                      </div>

                      <span className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-xs font-bold shadow-sm group-hover:opacity-95">
                        Xem chi tiết
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* 7. MODAL CHI TIẾT SẢN PHẨM & DANH SÁCH MÃ SỐ ACC (#82118 + MÚC BẰNG NGAY + PHÂN TRANG) */}
      {activeProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            className={`w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden my-auto ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-slate-100"
                : "bg-white border-slate-100 text-slate-800"
            }`}
          >
            {/* Header Modal */}
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-[#FF512F]/10 to-[#F97316]/10">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-[#EA580C]">
                  {activeProduct.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {activeProduct.description ||
                    "Chọn mã số tài khoản bên dưới hoặc nhấn Múc bằng ngay"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-red-100 hover:text-red-600 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body Modal */}
            <div className="p-5 max-h-[78vh] overflow-y-auto space-y-4">
              {loadingAccounts ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  Đang tải danh sách mã số tài khoản...
                </div>
              ) : productAccounts.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                    {paginatedAccounts.map((acc) => {
                      const accPrice = acc.custom_price ?? activeProduct.price;
                      return (
                        <div
                          key={acc.id}
                          className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition hover:border-[#FF512F] hover:shadow-md ${
                            darkMode
                              ? "bg-slate-800/70 border-slate-700"
                              : "bg-white border-slate-200"
                          }`}
                        >
                          <div>
                            <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                              <img
                                src={
                                  acc.preview_image ||
                                  activeProduct.image_url ||
                                  "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=600&auto=format&fit=crop"
                                }
                                alt={`#${acc.account_code}`}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-black/75 text-white text-[11px] font-extrabold">
                                #{acc.account_code}
                              </span>
                              {acc.preview_image && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewAccount(acc)}
                                  className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-white/90 text-slate-800 hover:bg-white shadow"
                                  title="Xem ảnh chi tiết"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="p-3">
                              <p className="text-xs font-extrabold text-[#EA580C]">
                                Mã số: #{acc.account_code}
                              </p>
                              <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 min-h-[2rem]">
                                {acc.account_note ||
                                  "Trắng thông tin, giao dịch tự động 24/7"}
                              </p>
                            </div>
                          </div>

                          <div className="px-3 pb-3 pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2">
                            <div className="text-sm font-black text-[#DC2626]">
                              {formatMoney(accPrice)}
                            </div>
                            <button
                              type="button"
                              disabled={buyingId === acc.id}
                              onClick={() =>
                                handleBuyAccount(activeProduct, acc)
                              }
                              className="w-full py-2 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] hover:opacity-95 text-white text-xs font-extrabold shadow-sm transition active:scale-95 disabled:opacity-60"
                            >
                              {buyingId === acc.id
                                ? "Đang xử lý..."
                                : "Múc bằng ngay"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Phân trang danh sách mã số acc */}
                  {totalAccountPages > 1 && (
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        disabled={accountPage === 1}
                        onClick={() =>
                          setAccountPage((p) => Math.max(1, p - 1))
                        }
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:border-[#FF512F]"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-xs font-bold px-3">
                        Trang {accountPage} / {totalAccountPages}
                      </span>
                      <button
                        type="button"
                        disabled={accountPage === totalAccountPages}
                        onClick={() =>
                          setAccountPage((p) =>
                            Math.min(totalAccountPages, p + 1)
                          )
                        }
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:border-[#FF512F]"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </>
              ) : (
                /* Trường hợp gói dịch vụ / sản phẩm mua trực tiếp không chia mã acc lẻ */
                <div className="flex flex-col sm:flex-row gap-5 items-center">
                  <img
                    src={
                      activeProduct.image_url ||
                      "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=600&auto=format&fit=crop"
                    }
                    alt={activeProduct.name}
                    className="w-full sm:w-64 aspect-[16/10] object-cover rounded-2xl border border-slate-200"
                  />
                  <div className="flex-1 space-y-3">
                    <h4 className="text-base font-extrabold">
                      {activeProduct.name}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-500">
                      {activeProduct.description ||
                        "Dịch vụ uy tín, xử lý tự động nhanh chóng."}
                    </p>
                    <div className="text-xl font-black text-[#DC2626]">
                      {formatMoney(activeProduct.price)}
                    </div>
                    <button
                      type="button"
                      disabled={buyingId === activeProduct.id}
                      onClick={() => handleBuyAccount(activeProduct)}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-sm font-extrabold shadow-md hover:opacity-95 transition"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>
                        {buyingId === activeProduct.id
                          ? "Đang thanh toán..."
                          : "Múc bằng ngay"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 8. MODAL XEM ẢNH CHI TIẾT ACC */}
      {previewAccount && (
        <div
          onClick={() => setPreviewAccount(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full bg-white dark:bg-slate-900 rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <span className="font-extrabold text-sm text-[#EA580C]">
                Ảnh chi tiết Acc #{previewAccount.account_code}
              </span>
              <button
                type="button"
                onClick={() => setPreviewAccount(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewAccount.preview_image || ""}
              alt={previewAccount.account_code}
              className="w-full max-h-[75vh] object-contain bg-black"
            />
          </div>
        </div>
      )}

      {/* 9. MODAL CHUYỂN KHOẢN NGÂN HÀNG / QR AUTO 24/7 */}
      {showBankModal && (
        <div
          onClick={() => setShowBankModal(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl space-y-4 ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-slate-100"
                : "bg-white border-slate-100 text-slate-800"
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-extrabold text-[#EA580C]">
                Chuyển Khoản Ngân Hàng Auto 24/7
              </h3>
              <button
                type="button"
                onClick={() => setShowBankModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="p-3 rounded-xl bg-orange-50/70 dark:bg-slate-800 flex items-center justify-between">
                <span className="text-slate-500">Ngân hàng:</span>
                <span className="font-extrabold">MB Bank (Quân Đội)</span>
              </div>

              <div className="p-3 rounded-xl bg-orange-50/70 dark:bg-slate-800 flex items-center justify-between">
                <span className="text-slate-500">Nội dung chuyển khoản:</span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      `NAP ${profile?.username || user?.email?.split("@")[0] || "SHOPKIETZ"}`,
                      "nội dung"
                    )
                  }
                  className="inline-flex items-center gap-1.5 font-extrabold text-[#DC2626]"
                >
                  <span>
                    NAP{" "}
                    {profile?.username ||
                      user?.email?.split("@")[0] ||
                      "SHOPKIETZ"}
                  </span>
                  {copiedField === "nội dung" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Link
                to="/nap-tien"
                onClick={() => setShowBankModal(false)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-xs font-bold shadow-sm"
              >
                Mở trang Nạp tiền đầy đủ
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* CSS hiệu ứng chạy chữ & viền sáng nhấp nháy Đỏ -> Cam nhạt cho thẻ danh mục */}
      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 24s linear infinite;
        }
        .animate-marquee:hover {
          animation-play-state: paused;
        }
        @keyframes redOrangeGlow {
          0%, 100% {
            border-color: #DC2626;
            box-shadow: 0 10px 25px -5px rgba(220, 38, 38, 0.35);
          }
          50% {
            border-color: #FDBA74;
            box-shadow: 0 10px 25px -5px rgba(249, 115, 22, 0.35);
          }
        }
        .category-glow-card:hover {
          animation: redOrangeGlow 1.4s infinite ease-in-out;
        }
      `}</style>
    </div>
  );
}
