import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Coins,
  Moon,
  Sun,
  ChevronDown,
  ChevronRight,
  Flame,
  User,
  LogOut,
  History,
  ShieldCheck,
  X,
  PackageX,
  CreditCard,
  Copy,
  Check,
  CheckCircle2,
  Info,
  ArrowLeft,
  Building2,
  Zap,
  Package,
  ShoppingCart,
  Clock,
  Phone,
  Mail,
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
  description: string | null;
  price: number;
  stock: number;
  category: string;
  status: string;
  created_at: string;
  image_url: string | null;
  product_type: "account" | "boost";
  account_availability: string;
}

interface Profile {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  balance: number;
  transfer_code: string | null;
  recharge_code: string | null;
  username: string | null;
  email: string | null;
  role: string | null;
  user_role: string | null;
}

interface RecentPurchase {
  product_name: string;
  product_category: string;
  price: number;
  created_at: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface PurchaseResult {
  order_code: string;
  total_price?: number;
  discount_amount?: number;
  account_infos?: string[];
  status?: string;
  is_boost?: boolean;
}

const CARD_TYPES = [
  { id: "viettel", apiCode: "VIETTEL", name: "Viettel" },
  { id: "vinaphone", apiCode: "VINAPHONE", name: "Vinaphone" },
  { id: "mobifone", apiCode: "MOBIFONE", name: "Mobifone" },
  { id: "garena", apiCode: "GARENA", name: "Garena" },
  { id: "zing", apiCode: "ZING", name: "Zing" },
];

const CARD_AMOUNTS = [
  10000, 20000, 30000, 50000, 100000, 200000, 300000, 500000, 1000000,
];

const BANK_INFO = {
  bankShort: "MB",
  bankFullName: "NGAN HANG TMCP QUAN DOI (MB BANK)",
  accountNumber: "0987672604",
  accountHolder: "VO ANH KIET",
};

const getDvrCode = (id: string) => {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) % 100000;
  }
  return `#DVR${String(Math.abs(hash)).padStart(5, "0")}`;
};

export default function Index() {
  const navigate = useNavigate();

  // Auth & Session
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCtv, setIsCtv] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // Store Data
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [shopSettings, setShopSettings] = useState<Record<string, string>>({});
  const [recentPurchases, setRecentPurchases] = useState<RecentPurchase[]>([]);
  const [loading, setLoading] = useState(true);

  // Hero right panel tab
  const [heroTab, setHeroTab] = useState<"card" | "bank">("card");

  // Flash sale countdown (đếm ngược đến hết giờ hiện tại)
  const [countdown, setCountdown] = useState({ h: "00", m: "59", s: "59" });

  // Hệ thống 3 Modal Nạp Tiền
  const [topupModalStep, setTopupModalStep] = useState<
    "none" | "method" | "card" | "bank"
  >("none");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Nạp thẻ state
  const [selectedCardId, setSelectedCardId] = useState("viettel");
  const [cardAmount, setCardAmount] = useState("");
  const [cardPin, setCardPin] = useState("");
  const [cardSerial, setCardSerial] = useState("");
  const [submittingCard, setSubmittingCard] = useState(false);

  // Product Detail & Checkout Modal
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [discountCode, setDiscountCode] = useState("");
  const [boostUsername, setBoostUsername] = useState("");
  const [boostPassword, setBoostPassword] = useState("");
  const [boostNote, setBoostNote] = useState("");
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [purchaseResult, setPurchaseResult] = useState<PurchaseResult | null>(
    null
  );

  useEffect(() => {
    const updateTimer = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      const diff = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diff / 3600)).padStart(2, "0");
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
      const s = String(diff % 60).padStart(2, "0");
      setCountdown({ h, m, s });
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetchAllData();
    initAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          setUser(session.user);
          fetchUserSession(session.user.id);
        } else {
          setUser(null);
          setProfile(null);
          setIsAdmin(false);
          setIsCtv(false);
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
      fetchUserSession(user.id);
    }
  };

  const fetchUserSession = async (authUserId: string) => {
    try {
      const [profileRes, sessionRes] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "id, user_id, display_name, avatar_url, balance, transfer_code, recharge_code, username, email, role, user_role"
          )
          .eq("user_id", authUserId)
          .single(),
        supabase.rpc("get_session_data"),
      ]);

      if (profileRes.data) {
        setProfile(profileRes.data as Profile);
      }

      if (sessionRes.data && typeof sessionRes.data === "object") {
        const sData = sessionRes.data as Record<string, any>;
        setIsAdmin(Boolean(sData.is_admin));
        setIsCtv(Boolean(sData.is_ctv));
      }
    } catch (err) {
      console.error("Lỗi tải thông tin tài khoản:", err);
    }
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
            "id, name, description, price, stock, category, status, created_at, image_url, product_type, account_availability"
          )
          .eq("status", "active")
          .order("created_at", { ascending: false }),
        supabase.from("shop_settings").select("key, value"),
        supabase.rpc("get_recent_purchases", { limit_count: 10 }),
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

  const sepayContent = useMemo(() => {
    return profile?.transfer_code || profile?.recharge_code || "VAK000";
  }, [profile]);

  const sepayQrUrl = useMemo(() => {
    return `https://qr.sepay.vn/img?acc=${BANK_INFO.accountNumber}&bank=${
      BANK_INFO.bankShort
    }&amount=&des=${encodeURIComponent(sepayContent)}`;
  }, [sepayContent]);

  const handleCardDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Vui lòng đăng nhập trước khi nạp thẻ!");
      navigate("/dang-nhap");
      return;
    }

    const cardCfg =
      CARD_TYPES.find((c) => c.id === selectedCardId) || CARD_TYPES[0];
    const amountNum = Number(cardAmount);
    const cleanPin = cardPin.trim();
    const cleanSerial = cardSerial.trim();

    if (!amountNum || amountNum < 10000) {
      toast.error("Vui lòng chọn mệnh giá thẻ hợp lệ!");
      return;
    }
    if (!cleanPin || !cleanSerial) {
      toast.error("Vui lòng nhập đầy đủ Mã thẻ và Số Seri!");
      return;
    }

    setSubmittingCard(true);
    try {
      const { data: insertData, error: insertError } = await supabase
        .from("topup_requests")
        .insert({
          user_id: user.id,
          amount: amountNum,
          method: `Thẻ cào ${cardCfg.name}`,
          note: `Seri: ${cleanSerial} | Mã: ${cleanPin} | Mệnh giá: ${amountNum.toLocaleString(
            "vi-VN"
          )}đ`,
        })
        .select("id")
        .single();

      if (insertError || !insertData) {
        throw insertError || new Error("Không thể tạo yêu cầu nạp thẻ");
      }

      await supabase.functions.invoke("charge-card", {
        body: {
          telco: cardCfg.apiCode,
          code: cleanPin,
          serial: cleanSerial,
          amount: amountNum,
          user_id: user.id,
          topup_request_id: insertData.id,
        },
      });

      toast.success(
        "Đã gửi thẻ cào thành công! Hệ thống đang xử lý tự động trong 1 - 3 phút."
      );
      setCardPin("");
      setCardSerial("");
      setCardAmount("");
      setTopupModalStep("none");
    } catch (err: any) {
      toast.error(err?.message || "Gửi thẻ thất bại, vui lòng thử lại.");
    } finally {
      setSubmittingCard(false);
    }
  };

  const openProductModal = (prod: Product) => {
    setActiveProduct(prod);
    setQuantity(1);
    setDiscountCode("");
    setBoostUsername("");
    setBoostPassword("");
    setBoostNote("");
    setPurchaseResult(null);
  };

  const handlePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct) return;

    if (!user) {
      toast.error("Vui lòng đăng nhập để mua hàng!");
      navigate("/dang-nhap");
      return;
    }

    setIsPurchasing(true);
    try {
      if (activeProduct.product_type === "boost") {
        if (!boostUsername.trim() || !boostPassword.trim()) {
          toast.error("Vui lòng nhập đầy đủ Tài khoản và Mật khẩu Roblox!");
          setIsPurchasing(false);
          return;
        }

        const { data, error } = await supabase.rpc("purchase_boost", {
          p_user_id: user.id,
          p_product_id: activeProduct.id,
          p_username: boostUsername.trim(),
          p_password: boostPassword.trim(),
          p_note: boostNote.trim(),
        });

        if (error) throw error;
        const res = data as Record<string, any>;
        if (!res?.success) {
          toast.error(res?.error || "Đặt đơn cày thuê thất bại!");
          return;
        }

        setPurchaseResult({
          order_code: res.order_code,
          total_price: activeProduct.price,
          status: "pending",
          is_boost: true,
        });
        toast.success(
          `Đặt dịch vụ cày thuê thành công! Mã đơn: ${res.order_code}`
        );
      } else {
        const { data, error } = await supabase.rpc("purchase_product_batch", {
          p_user_id: user.id,
          p_product_id: activeProduct.id,
          p_quantity: quantity,
          p_discount_code: discountCode.trim() || null,
        });

        if (error) throw error;
        const res = data as Record<string, any>;
        if (!res?.success) {
          toast.error(res?.error || "Thanh toán thất bại!");
          return;
        }

        setPurchaseResult({
          order_code: res.order_code,
          total_price: res.total_price,
          discount_amount: res.discount_amount,
          account_infos: Array.isArray(res.account_infos)
            ? res.account_infos
            : [],
          status: res.status,
          is_boost: false,
        });
        toast.success(`Mua thành công! Mã đơn: ${res.order_code}`);
      }

      await Promise.all([fetchUserSession(user.id), fetchAllData()]);
    } catch (err: any) {
      toast.error(err?.message || "Giao dịch thất bại, vui lòng thử lại.");
    } finally {
      setIsPurchasing(false);
    }
  };

  const formatMoney = (val: number | null | undefined) =>
    `${(val ?? 0).toLocaleString("vi-VN")}đ`;

  const saleProducts = products.slice(0, 5);
  const selectedCategoryObj = categories.find((c) => c.id === selectedCategory);

  const filteredProducts =
    selectedCategory === "all" || !selectedCategoryObj
      ? []
      : products.filter((p) => {
          const prodCat = (p.category || "").trim().toLowerCase();
          return (
            prodCat === selectedCategoryObj.name.trim().toLowerCase() ||
            prodCat === selectedCategoryObj.slug.trim().toLowerCase()
          );
        });

  const shopLogoUrl = (
    shopSettings.shop_logo ||
    shopSettings.logo_url ||
    shopSettings.site_logo ||
    ""
  ).trim();

  const heroBannerImg = (
    shopSettings.hero_banner ||
    shopSettings.banner_url ||
    ""
  ).trim();

  const currentHour = new Date().getHours();
  const slot1 = `${String(currentHour).padStart(2, "0")}:00`;
  const slot2 = `${String((currentHour + 1) % 24).padStart(2, "0")}:00`;
  const slot3 = `${String((currentHour + 2) % 24).padStart(2, "0")}:00`;

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-[#f5f5f5] text-gray-900"
      } font-sans antialiased flex flex-col`}
    >
      {/* 1. HEADER ĐỎ – TRẮNG 1 TẦNG GỌN NHƯ VIDEO */}
      <header
        className={`sticky top-0 z-40 border-b shadow-sm transition-colors ${
          darkMode
            ? "bg-slate-900 border-slate-800"
            : "bg-white border-gray-200"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link
            to="/"
            onClick={() => setSelectedCategory("all")}
            className="flex items-center gap-2 shrink-0"
          >
            {shopLogoUrl ? (
              <img
                src={shopLogoUrl}
                alt="DICHVUROBLOX4.STORE"
                className="h-10 w-auto max-w-[190px] object-contain rounded-lg"
              />
            ) : (
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-sm">
                  <Flame className="w-5 h-5 fill-white" />
                </div>
                <span className="font-black text-base sm:text-lg tracking-tight text-red-600">
                  DICHVUROBLOX4
                </span>
              </div>
            )}
          </Link>

          <nav className="hidden md:flex items-center gap-1 text-[13px] font-extrabold uppercase tracking-wide">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`px-3.5 py-2 rounded-lg transition-colors cursor-pointer ${
                selectedCategory === "all"
                  ? "text-red-600 bg-red-50 dark:bg-red-950/40"
                  : "hover:text-red-600"
              }`}
            >
              Trang chủ
            </button>
            <button
              type="button"
              onClick={() => setTopupModalStep("method")}
              className="px-3.5 py-2 rounded-lg hover:text-red-600 transition-colors cursor-pointer"
            >
              Nạp thẻ
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                document
                  .getElementById("danh-muc-shop")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="px-3.5 py-2 rounded-lg hover:text-red-600 transition-colors cursor-pointer"
            >
              Kho acc
            </button>
            <Link
              to="/lich-su-mua"
              className="px-3.5 py-2 rounded-lg hover:text-red-600 transition-colors"
            >
              Đơn hàng
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTopupModalStep("method")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span className="hidden sm:inline">Nạp tiền</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              title="Đổi giao diện Sáng / Tối"
              className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                darkMode
                  ? "bg-slate-800 border-slate-700 text-amber-400"
                  : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                    darkMode
                      ? "bg-slate-800 border-slate-700"
                      : "bg-white border-gray-200 hover:border-red-300"
                  }`}
                >
                  <div className="w-7 h-7 rounded-md bg-red-600 text-white font-bold text-xs flex items-center justify-center uppercase overflow-hidden">
                    {profile?.avatar_url &&
                    !profile.avatar_url.includes("default-avatar.png") ? (
                      <img
                        src={profile.avatar_url}
                        alt="Avatar"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (
                        profile?.display_name ||
                        profile?.username ||
                        user.email ||
                        "U"
                      )
                        .charAt(0)
                        .toUpperCase()
                    )}
                  </div>
                  <div className="hidden sm:flex flex-col items-start text-left leading-tight">
                    <span className="text-[11px] font-extrabold truncate max-w-[90px] uppercase">
                      {profile?.display_name ||
                        profile?.username ||
                        user.email?.split("@")[0]}
                    </span>
                    <span className="text-[11px] font-black text-red-600 font-mono">
                      {formatMoney(profile?.balance)}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                </button>

                {showUserMenu && (
                  <div
                    className={`absolute right-0 mt-2 w-56 rounded-xl shadow-xl border py-2 z-50 ${
                      darkMode
                        ? "bg-slate-900 border-slate-800"
                        : "bg-white border-gray-200"
                    }`}
                  >
                    <div className="px-4 py-2 border-b border-gray-100 dark:border-slate-800">
                      <p className="text-xs text-gray-400">Số dư hiện tại</p>
                      <p className="text-sm font-black text-red-600">
                        {formatMoney(profile?.balance)}
                      </p>
                      {profile?.transfer_code && (
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Mã nạp:{" "}
                          <span className="font-bold text-red-600">
                            {profile.transfer_code}
                          </span>
                        </p>
                      )}
                    </div>

                    {(isAdmin || isCtv) && (
                      <Link
                        to="/admin"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-slate-800"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {isAdmin
                            ? "Trang Quản Trị Admin"
                            : "Trang Cộng Tác Viên"}
                        </span>
                      </Link>
                    )}

                    <Link
                      to="/tai-khoan"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium hover:bg-gray-50 dark:hover:bg-slate-800"
                    >
                      <User className="w-4 h-4 text-gray-400" />
                      <span>Thông tin tài khoản</span>
                    </Link>

                    <Link
                      to="/lich-su-mua"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium hover:bg-gray-50 dark:hover:bg-slate-800"
                    >
                      <History className="w-4 h-4 text-gray-400" />
                      <span>Lịch sử mua hàng</span>
                    </Link>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 mt-1 border-t border-gray-100 dark:border-slate-800 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/dang-nhap"
                className="px-4 py-2 rounded-lg bg-gray-900 dark:bg-red-600 text-white text-xs sm:text-sm font-extrabold uppercase tracking-wide hover:opacity-90 transition-opacity"
              >
                Đăng nhập
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto w-full px-4 pt-5 pb-12 space-y-5 flex-1">
        {/* NẾU ĐANG XEM 1 DANH MỤC CỤ THỂ */}
        {selectedCategory !== "all" && selectedCategoryObj ? (
          <section className="space-y-4">
            <div
              className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs ${
                darkMode
                  ? "bg-slate-900 border-slate-800"
                  : "bg-white border-gray-200"
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-800 dark:bg-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại</span>
                </button>
                <span className="text-xs font-bold uppercase text-gray-400">
                  Kho acc
                </span>
              </div>
              <h1 className="text-base sm:text-xl font-black uppercase text-red-600">
                {selectedCategoryObj.name}
              </h1>
            </div>

            {filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredProducts.map((prod) => {
                  const displayImg =
                    prod.image_url || selectedCategoryObj.image_url || "";
                  return (
                    <div
                      key={prod.id}
                      className={`group rounded-xl border overflow-hidden flex flex-col justify-between transition-all hover:shadow-md ${
                        darkMode
                          ? "bg-slate-900 border-slate-800 hover:border-red-500/60"
                          : "bg-white border-gray-200 hover:border-red-400"
                      }`}
                    >
                      <div>
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-gray-100 dark:bg-slate-800">
                          {displayImg && (
                            <img
                              src={displayImg}
                              alt={prod.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          )}
                          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[11px] font-extrabold">
                            {getDvrCode(prod.id)}
                          </span>
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                            Còn {prod.stock}
                          </span>
                        </div>

                        <div className="p-3.5 space-y-2">
                          <h3 className="font-extrabold text-xs sm:text-sm uppercase line-clamp-2 min-h-[2.5rem]">
                            {prod.name}
                          </h3>
                          <div className="flex items-baseline gap-2">
                            <span className="text-base font-black text-red-600 font-mono">
                              {formatMoney(prod.price)}
                            </span>
                            <span className="text-xs text-gray-400 line-through font-mono">
                              {formatMoney(prod.price * 2)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="px-3.5 pb-3.5">
                        <button
                          type="button"
                          onClick={() => openProductModal(prod)}
                          className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold uppercase transition-colors cursor-pointer"
                        >
                          Mua ngay
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                className={`rounded-2xl border py-14 px-6 text-center max-w-xl mx-auto ${
                  darkMode
                    ? "bg-slate-900 border-slate-800"
                    : "bg-white border-gray-200"
                }`}
              >
                <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
                  <PackageX className="w-9 h-9" />
                </div>
                <h2 className="text-lg font-black mb-1.5">Đang hết hàng</h2>
                <p className="text-xs sm:text-sm text-gray-500 max-w-sm mx-auto mb-5">
                  Danh mục này tạm thời hết tài khoản. Shop đang cập nhật thêm,
                  bạn quay lại sau nhé!
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="px-6 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
                >
                  Xem danh mục khác
                </button>
              </div>
            )}
          </section>
        ) : (
          /* TRANG CHỦ CHÍNH */
          <>
            {/* 2. HERO 2 CỘT (BANNER 65% + FORM NẠP THẺ / CHUYỂN KHOẢN 35%) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div
                className={`lg:col-span-8 rounded-xl overflow-hidden border flex flex-col justify-between shadow-xs ${
                  darkMode
                    ? "bg-slate-900 border-slate-800"
                    : "bg-white border-gray-200"
                }`}
              >
                <div className="relative flex-1 min-h-[240px] sm:min-h-[300px] w-full bg-gradient-to-br from-red-700 via-red-600 to-orange-600 flex items-center justify-center overflow-hidden">
                  {heroBannerImg ? (
                    <img
                      src={heroBannerImg}
                      alt="DICHVUROBLOX4.STORE Banner"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="px-6 py-10 text-center space-y-3 select-none">
                      <span className="inline-block px-3.5 py-1 rounded-full bg-amber-300 text-red-900 text-[11px] sm:text-xs font-black uppercase tracking-wider shadow">
                        SHOP ROBLOX UY TÍN TỰ ĐỘNG 24/7
                      </span>
                      <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight drop-shadow">
                        DICHVUROBLOX4.STORE
                      </h1>
                      <p className="text-xs sm:text-sm text-red-50 font-medium max-w-md mx-auto">
                        Kho Acc Blox Fruits giá rẻ, giao dịch tự động nhận ngay
                        sau 1 giây - Bảo hành uy tín 100%
                      </p>
                    </div>
                  )}
                </div>

                <div
                  className={`px-4 py-2.5 flex items-center justify-between text-xs border-t ${
                    darkMode
                      ? "bg-slate-900 border-slate-800 text-slate-300"
                      : "bg-white border-gray-100 text-gray-600"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-red-600">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Giao dịch tự động 24/7 • Bảo hành uy tín</span>
                  </div>
                  <span className="text-gray-400 font-semibold hidden sm:inline">
                    dichvuroblox4.store
                  </span>
                </div>
              </div>

              {/* Cột phải: Card trắng 2 Tab (NẠP THẺ / CHUYỂN KHOẢN) */}
              <div
                className={`lg:col-span-4 rounded-xl border overflow-hidden flex flex-col shadow-xs ${
                  darkMode
                    ? "bg-slate-900 border-slate-800"
                    : "bg-white border-gray-200"
                }`}
              >
                <div className="grid grid-cols-2 border-b border-gray-200 dark:border-slate-800 text-xs font-extrabold uppercase">
                  <button
                    type="button"
                    onClick={() => setHeroTab("card")}
                    className={`py-3 transition-colors cursor-pointer ${
                      heroTab === "card"
                        ? "bg-red-600 text-white"
                        : "hover:text-red-600"
                    }`}
                  >
                    Nạp thẻ cào
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroTab("bank")}
                    className={`py-3 transition-colors cursor-pointer ${
                      heroTab === "bank"
                        ? "bg-red-600 text-white"
                        : "hover:text-red-600"
                    }`}
                  >
                    Chuyển khoản QR
                  </button>
                </div>

                {heroTab === "card" ? (
                  <form
                    onSubmit={handleCardDeposit}
                    className="p-4 flex-1 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-2.5">
                      <select
                        value={selectedCardId}
                        onChange={(e) => setSelectedCardId(e.target.value)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-xs font-bold outline-none focus:border-red-500 ${
                          darkMode
                            ? "bg-slate-800 border-slate-700"
                            : "bg-gray-50 border-gray-200"
                        }`}
                      >
                        {CARD_TYPES.map((c) => (
                          <option key={c.id} value={c.id}>
                            Nhà mạng: {c.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={cardAmount}
                        onChange={(e) => setCardAmount(e.target.value)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-xs font-bold outline-none focus:border-red-500 ${
                          darkMode
                            ? "bg-slate-800 border-slate-700"
                            : "bg-gray-50 border-gray-200"
                        }`}
                      >
                        <option value="">-- Chọn mệnh giá --</option>
                        {CARD_AMOUNTS.map((amt) => (
                          <option key={amt} value={amt}>
                            {amt.toLocaleString("vi-VN")}đ
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        placeholder="Nhập số Seri thẻ..."
                        value={cardSerial}
                        onChange={(e) => setCardSerial(e.target.value)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-xs outline-none focus:border-red-500 ${
                          darkMode
                            ? "bg-slate-800 border-slate-700"
                            : "bg-gray-50 border-gray-200"
                        }`}
                      />

                      <input
                        type="text"
                        placeholder="Nhập mã thẻ (PIN)..."
                        value={cardPin}
                        onChange={(e) => setCardPin(e.target.value)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-xs outline-none focus:border-red-500 ${
                          darkMode
                            ? "bg-slate-800 border-slate-700"
                            : "bg-gray-50 border-gray-200"
                        }`}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingCard}
                      className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-black uppercase tracking-wide shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {submittingCard ? "Đang gửi thẻ..." : "Nạp thẻ ngay"}
                    </button>
                  </form>
                ) : (
                  <div className="p-4 flex-1 flex flex-col items-center justify-between gap-2 text-center">
                    <img
                      src={sepayQrUrl}
                      alt="QR MB Bank"
                      className="w-36 h-36 object-contain rounded-lg border border-gray-200 bg-white p-1"
                    />
                    <div className="w-full space-y-1 text-xs">
                      <p className="font-bold text-gray-500">
                        MB Bank •{" "}
                        <span className="text-gray-900 dark:text-white font-black">
                          {BANK_INFO.accountNumber}
                        </span>
                      </p>
                      <div className="flex items-center justify-center gap-2">
                        <span className="px-2.5 py-1 rounded bg-red-50 text-red-600 font-black font-mono">
                          {sepayContent}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(sepayContent, "Nội dung")}
                          className="px-2.5 py-1 rounded bg-red-600 text-white font-bold text-[11px] cursor-pointer"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTopupModalStep("bank")}
                      className="w-full py-2 rounded-lg border border-red-600 text-red-600 hover:bg-red-50 text-xs font-extrabold cursor-pointer"
                    >
                      Mở phóng to QR
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* 3. THANH THÔNG BÁO GIAO DỊCH MỚI (MARQUEE) */}
            {recentPurchases.length > 0 && (
              <section
                className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-3 overflow-hidden shadow-xs ${
                  darkMode
                    ? "bg-slate-900 border-slate-800"
                    : "bg-white border-gray-200"
                }`}
              >
                <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-black uppercase">
                  <Zap className="w-3.5 h-3.5 fill-white" />
                  Mới mua
                </span>
                <div className="flex-1 overflow-x-auto no-scrollbar flex items-center gap-6 whitespace-nowrap text-xs">
                  {recentPurchases.map((item, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5">
                      <span className="font-extrabold text-red-600">
                        {item.display_name || "Khách hàng"}
                      </span>
                      <span className="text-gray-400">vừa mua</span>
                      <span className="font-bold">{item.product_name}</span>
                      <span className="font-black text-red-600 font-mono">
                        ({formatMoney(item.price)})
                      </span>
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* 4. KHỐI GIỜ VÀNG GIẢM GIÁ (FLASH SALE + ĐẾM NGƯỢC) */}
            {saleProducts.length > 0 && (
              <section className="rounded-xl bg-gradient-to-r from-red-600 via-red-600 to-orange-500 p-4 sm:p-5 text-white shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Flame className="w-6 h-6 text-amber-200 fill-amber-200 animate-pulse" />
                    <h2 className="text-base sm:text-xl font-black uppercase tracking-tight">
                      Giờ Vàng Giảm Giá
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-extrabold">
                    <Clock className="w-4 h-4 text-amber-200" />
                    <span className="hidden sm:inline">Kết thúc sau:</span>
                    <span className="px-2 py-1 rounded bg-white text-red-600 font-mono font-black">
                      {countdown.h}
                    </span>
                    <span>:</span>
                    <span className="px-2 py-1 rounded bg-white text-red-600 font-mono font-black">
                      {countdown.m}
                    </span>
                    <span>:</span>
                    <span className="px-2 py-1 rounded bg-white text-red-600 font-mono font-black">
                      {countdown.s}
                    </span>
                  </div>
                </div>

                {/* Tab khung giờ */}
                <div className="grid grid-cols-3 gap-2 max-w-md text-center">
                  <div className="rounded-lg bg-white text-red-600 py-1.5 px-2 shadow-xs">
                    <div className="text-xs font-black">{slot1}</div>
                    <div className="text-[10px] font-bold">Đang diễn ra</div>
                  </div>
                  <div className="rounded-lg bg-white/20 text-white py-1.5 px-2">
                    <div className="text-xs font-black">{slot2}</div>
                    <div className="text-[10px] font-semibold opacity-90">
                      Sắp diễn ra
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/20 text-white py-1.5 px-2">
                    <div className="text-xs font-black">{slot3}</div>
                    <div className="text-[10px] font-semibold opacity-90">
                      Sắp diễn ra
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {saleProducts.map((prod) => (
                    <div
                      key={prod.id}
                      onClick={() => openProductModal(prod)}
                      className="rounded-xl bg-white text-gray-900 overflow-hidden shadow-sm hover:-translate-y-1 transition-transform cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative aspect-[16/10] w-full bg-gray-100 overflow-hidden">
                          {prod.image_url && (
                            <img
                              src={prod.image_url}
                              alt={prod.name}
                              className="w-full h-full object-cover"
                            />
                          )}
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-black">
                            -38%
                          </span>
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold">
                            {getDvrCode(prod.id)}
                          </span>
                        </div>
                        <div className="p-2.5 space-y-1">
                          <p className="text-xs font-extrabold line-clamp-1 uppercase">
                            {prod.name}
                          </p>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-sm font-black text-red-600 font-mono">
                              {formatMoney(prod.price)}
                            </span>
                            <span className="text-[10px] text-gray-400 line-through font-mono">
                              {formatMoney(Math.round(prod.price * 1.6))}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="px-2.5 pb-2.5">
                        <div className="w-full py-1.5 rounded-md bg-red-600 text-white text-[11px] font-black text-center uppercase">
                          Xem ngay
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 5. DANH MỤC GAME & DỊCH VỤ */}
            <section id="danh-muc-shop" className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-6 rounded-full bg-red-600" />
                  <h2 className="text-base sm:text-xl font-black uppercase tracking-tight">
                    Danh Mục Acc &amp; Dịch Vụ
                  </h2>
                </div>
                <span className="text-xs font-bold text-gray-500">
                  {categories.length} danh mục
                </span>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-64 rounded-xl bg-gray-200 dark:bg-slate-800 animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {categories.map((cat) => {
                    const catProds = products.filter((p) => {
                      const prodCat = (p.category || "").trim().toLowerCase();
                      return (
                        prodCat === cat.name.trim().toLowerCase() ||
                        prodCat === cat.slug.trim().toLowerCase()
                      );
                    });

                    const totalStock = catProds.reduce(
                      (sum, p) => sum + (Number(p.stock) || 0),
                      0
                    );
                    const soldFromCol = catProds.reduce(
                      (sum, p) => sum + (Number((p as any).sold_count) || 0),
                      0
                    );
                    const soldFromRecent = recentPurchases.filter((r) => {
                      const rCat = (r.product_category || "")
                        .trim()
                        .toLowerCase();
                      return (
                        rCat === cat.name.trim().toLowerCase() ||
                        rCat === cat.slug.trim().toLowerCase()
                      );
                    }).length;
                    const totalSold = soldFromCol + soldFromRecent;

                    const cheapestProd = [...catProds].sort(
                      (a, b) => a.price - b.price
                    )[0];
                    const price = cheapestProd?.price || 0;
                    const originalPrice =
                      Number((cheapestProd as any)?.original_price) ||
                      (price > 0 ? price * 2 : 0);

                    return (
                      <div
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`group rounded-xl border overflow-hidden cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md ${
                          darkMode
                            ? "bg-slate-900 border-slate-800 hover:border-red-500"
                            : "bg-white border-gray-200 hover:border-red-400"
                        }`}
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-gray-100 dark:bg-slate-800">
                          {cat.image_url && (
                            <img
                              src={cat.image_url}
                              alt={cat.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          )}
                        </div>

                        <div className="p-3.5 space-y-2.5">
                          <h3 className="font-extrabold text-sm uppercase line-clamp-2 min-h-[2.5rem] group-hover:text-red-600 transition-colors">
                            {cat.name}
                          </h3>

                          <div className="flex items-center gap-2 text-[11px] font-bold">
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-emerald-700 dark:text-emerald-400">
                              <Package className="w-3 h-3" />
                              Còn {totalStock.toLocaleString("vi-VN")}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-gray-100 dark:bg-slate-800 px-2 py-0.5 text-gray-600 dark:text-slate-300">
                              <ShoppingCart className="w-3 h-3" />
                              Đã bán {totalSold.toLocaleString("vi-VN")}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <div>
                              {originalPrice > price && price > 0 && (
                                <p className="text-[11px] text-gray-400 line-through font-mono leading-none">
                                  {formatMoney(originalPrice)}
                                </p>
                              )}
                              <p className="text-sm font-black text-red-600 font-mono">
                                {price > 0 ? formatMoney(price) : "Liên hệ"}
                              </p>
                            </div>
                            <span className="px-3 py-1.5 rounded-lg bg-red-600 group-hover:bg-red-700 text-white text-xs font-extrabold uppercase transition-colors">
                              Xem ngay
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* FOOTER NỀN TỐI ĐÚNG PHONG CÁCH VIDEO */}
      <footer className="bg-[#0f172a] text-slate-300 mt-auto">
        <div className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-white font-black text-base">
              <Flame className="w-5 h-5 text-red-500 fill-red-500" />
              <span>DICHVUROBLOX4.STORE</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Hệ thống bán tài khoản Roblox &amp; dịch vụ cày thuê Blox Fruits
              tự động 24/7. Cam kết uy tín, bảo mật và hỗ trợ tận tình.
            </p>
          </div>
          <div className="space-y-2">
            <h4 className="text-white font-extrabold uppercase tracking-wide">
              Liên hệ hỗ trợ
            </h4>
            <p className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-red-500" />
              <span>Hotline / Zalo: 0987672604</span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-red-500" />
              <span>Email: voanhkietcskh@gmail.com</span>
            </p>
          </div>
          <div className="space-y-2">
            <h4 className="text-white font-extrabold uppercase tracking-wide">
              Liên kết nhanh
            </h4>
            <div className="flex flex-col gap-1.5">
              <Link to="/lich-su-mua" className="hover:text-white">
                Lịch sử mua hàng
              </Link>
              <Link to="/lich-su-nap" className="hover:text-white">
                Lịch sử nạp thẻ
              </Link>
              <Link to="/quy-dinh-nap-the" className="hover:text-white">
                Quy định nạp thẻ
              </Link>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 py-3 text-center text-[11px] text-slate-500">
          © 2026 DICHVUROBLOX4.STORE — All rights reserved.
        </div>
      </footer>

      {/* 3 MODAL NẠP TIỀN */}
      {topupModalStep !== "none" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          {topupModalStep === "method" && (
            <div
              className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
                darkMode
                  ? "bg-slate-900 border-slate-800 text-slate-100"
                  : "bg-white border-gray-200 text-gray-900"
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black uppercase">
                  Chọn phương thức nạp tiền
                </h3>
                <button
                  type="button"
                  onClick={() => setTopupModalStep("none")}
                  className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setTopupModalStep("card")}
                  className="w-full p-4 rounded-xl border border-gray-200 dark:border-slate-700 hover:border-red-500 flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm">Nạp thẻ cào</p>
                      <p className="text-xs text-gray-500">
                        Viettel, Vina, Mobi, Garena, Zing (Tự động 24/7)
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </button>

                <button
                  type="button"
                  onClick={() => setTopupModalStep("bank")}
                  className="w-full p-4 rounded-xl border border-gray-200 dark:border-slate-700 hover:border-red-500 flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm">
                        Ngân Hàng (Bank ATM)
                      </p>
                      <p className="text-xs text-gray-500">
                        MB Bank QR tự động • Nhận 100% giá trị
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </button>
              </div>
            </div>
          )}

          {topupModalStep === "card" && (
            <div
              className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
                darkMode
                  ? "bg-slate-900 border-slate-800 text-slate-100"
                  : "bg-white border-gray-200 text-gray-900"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTopupModalStep("method")}
                    className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <h3 className="text-base font-black uppercase">
                    Nạp thẻ cào tự động
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTopupModalStep("none")}
                  className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCardDeposit} className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {CARD_TYPES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCardId(c.id)}
                      className={`py-2 px-2 rounded-lg border text-xs font-extrabold transition-colors cursor-pointer ${
                        selectedCardId === c.id
                          ? "border-red-600 bg-red-50 text-red-600"
                          : "border-gray-200 dark:border-slate-700"
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>

                <select
                  value={cardAmount}
                  onChange={(e) => setCardAmount(e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2.5 text-xs font-bold outline-none focus:border-red-500 ${
                    darkMode
                      ? "bg-slate-800 border-slate-700"
                      : "bg-gray-50 border-gray-200"
                  }`}
                >
                  <option value="">-- Chọn mệnh giá thẻ --</option>
                  {CARD_AMOUNTS.map((amt) => (
                    <option key={amt} value={amt}>
                      {amt.toLocaleString("vi-VN")}đ (Nhận{" "}
                      {(amt * 0.8).toLocaleString("vi-VN")}đ)
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="Nhập mã thẻ (PIN)..."
                  value={cardPin}
                  onChange={(e) => setCardPin(e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2.5 text-xs outline-none focus:border-red-500 ${
                    darkMode
                      ? "bg-slate-800 border-slate-700"
                      : "bg-gray-50 border-gray-200"
                  }`}
                />

                <input
                  type="text"
                  placeholder="Nhập số Seri thẻ..."
                  value={cardSerial}
                  onChange={(e) => setCardSerial(e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2.5 text-xs outline-none focus:border-red-500 ${
                    darkMode
                      ? "bg-slate-800 border-slate-700"
                      : "bg-gray-50 border-gray-200"
                  }`}
                />

                <button
                  type="submit"
                  disabled={submittingCard}
                  className="w-full py-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-black uppercase shadow-sm transition-colors cursor-pointer"
                >
                  {submittingCard ? "Đang xử lý..." : "Nạp Thẻ Ngay"}
                </button>
              </form>
            </div>
          )}

          {topupModalStep === "bank" && (
            <div
              className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto ${
                darkMode
                  ? "bg-slate-900 border-slate-800 text-slate-100"
                  : "bg-white border-gray-200 text-gray-900"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTopupModalStep("method")}
                    className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <h3 className="text-base font-black uppercase">
                    Ngân hàng (Bank ATM) - Tự động
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTopupModalStep("none")}
                  className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="bg-white p-3 rounded-xl border border-gray-200 flex flex-col items-center">
                  <img
                    src={sepayQrUrl}
                    alt="QR Chuyển Khoản MB Bank"
                    className="w-44 h-44 object-contain"
                  />
                  <span className="text-[11px] font-bold text-gray-500 mt-1">
                    Quét mã QR bằng App Ngân Hàng
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700">
                    <p className="text-gray-400 text-[11px]">Ngân hàng</p>
                    <p className="font-extrabold text-blue-600">
                      {BANK_INFO.bankFullName}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 flex items-center justify-between">
                    <div>
                      <p className="text-gray-400 text-[11px]">Số tài khoản</p>
                      <p className="font-black text-sm">
                        {BANK_INFO.accountNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(BANK_INFO.accountNumber, "Số tài khoản")
                      }
                      className="px-2.5 py-1.5 rounded bg-red-600 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedField === "Số tài khoản" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copy</span>
                    </button>
                  </div>

                  <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700">
                    <p className="text-gray-400 text-[11px]">Chủ tài khoản</p>
                    <p className="font-extrabold">{BANK_INFO.accountHolder}</p>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-red-600 uppercase">
                    Nội dung chuyển khoản (Bắt buộc)
                  </p>
                  <p className="text-base font-black text-red-600 font-mono">
                    {sepayContent}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(sepayContent, "Nội dung chuyển khoản")
                  }
                  className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedField === "Nội dung chuyển khoản" ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>Copy</span>
                </button>
              </div>

              <div className="rounded-xl bg-amber-50 dark:bg-slate-800 p-3 text-xs space-y-1 text-gray-600 dark:text-slate-300">
                <p className="font-extrabold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <Info className="w-4 h-4" />
                  <span>Lưu ý nạp tự động:</span>
                </p>
                <p>
                  • Cộng tiền tự động sau 10 - 30 giây khi ghi đúng nội dung{" "}
                  <b>{sepayContent}</b>.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL CHI TIẾT & THANH TOÁN SẢN PHẨM */}
      {activeProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-slate-100"
                : "bg-white border-gray-200 text-gray-900"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-extrabold uppercase text-red-600">
                  {activeProduct.category} • {getDvrCode(activeProduct.id)}
                </span>
                <h3 className="text-base font-black uppercase mt-0.5">
                  {activeProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeProduct.description && (
              <p className="text-xs text-gray-500 bg-gray-50 dark:bg-slate-800 p-3 rounded-lg leading-relaxed">
                {activeProduct.description}
              </p>
            )}

            {purchaseResult ? (
              <div className="space-y-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200">
                <div className="flex items-center gap-2 text-emerald-700 font-black text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Thanh toán thành công!</span>
                </div>
                <p className="text-xs">
                  Mã đơn hàng:{" "}
                  <b className="text-red-600">{purchaseResult.order_code}</b>
                </p>

                {purchaseResult.account_infos &&
                  purchaseResult.account_infos.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold">Thông tin tài khoản:</p>
                      {purchaseResult.account_infos.map((acc, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border text-xs font-mono flex items-center justify-between gap-2"
                        >
                          <span className="break-all">{acc}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(acc, "Tài khoản")}
                            className="shrink-0 px-2 py-1 rounded bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Copy
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                <button
                  type="button"
                  onClick={() => setActiveProduct(null)}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            ) : (
              <form onSubmit={handlePurchase} className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-slate-800">
                  <span className="text-xs font-bold">Giá bán:</span>
                  <span className="text-lg font-black text-red-600 font-mono">
                    {formatMoney(activeProduct.price)}
                  </span>
                </div>

                {activeProduct.product_type === "boost" ? (
                  <>
                    <input
                      type="text"
                      required
                      placeholder="Tài khoản Roblox..."
                      value={boostUsername}
                      onChange={(e) => setBoostUsername(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-red-500 ${
                        darkMode
                          ? "bg-slate-800 border-slate-700"
                          : "bg-gray-50 border-gray-200"
                      }`}
                    />
                    <input
                      type="text"
                      required
                      placeholder="Mật khẩu Roblox..."
                      value={boostPassword}
                      onChange={(e) => setBoostPassword(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-red-500 ${
                        darkMode
                          ? "bg-slate-800 border-slate-700"
                          : "bg-gray-50 border-gray-200"
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="Ghi chú cho Admin (tùy chọn)"
                      value={boostNote}
                      onChange={(e) => setBoostNote(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-red-500 ${
                        darkMode
                          ? "bg-slate-800 border-slate-700"
                          : "bg-gray-50 border-gray-200"
                      }`}
                    />
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, activeProduct.stock)}
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(1, Number(e.target.value)))
                      }
                      className={`w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:border-red-500 ${
                        darkMode
                          ? "bg-slate-800 border-slate-700"
                          : "bg-gray-50 border-gray-200"
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="Mã giảm giá"
                      value={discountCode}
                      onChange={(e) => setDiscountCode(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-xs uppercase outline-none focus:border-red-500 ${
                        darkMode
                          ? "bg-slate-800 border-slate-700"
                          : "bg-gray-50 border-gray-200"
                      }`}
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isPurchasing || activeProduct.stock <= 0}
                  className="w-full py-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-black uppercase shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isPurchasing
                    ? "Đang thanh toán..."
                    : activeProduct.stock <= 0
                    ? "Tạm hết hàng"
                    : `Thanh toán ${formatMoney(
                        activeProduct.price *
                          (activeProduct.product_type === "boost" ? 1 : quantity)
                      )}`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
