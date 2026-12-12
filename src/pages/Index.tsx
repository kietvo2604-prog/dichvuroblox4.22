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
  {
    id: "viettel",
    apiCode: "VIETTEL",
    name: "Viettel",
    color: "text-red-600",
    serialLengths: [11, 14],
    codeLengths: [13, 15],
    serialHint: "11 hoặc 14 số",
    codeHint: "13 hoặc 15 số",
  },
  {
    id: "vinaphone",
    apiCode: "VINAPHONE",
    name: "Vinaphone",
    color: "text-blue-600",
    serialLengths: [14],
    codeLengths: [12, 14],
    serialHint: "14 số",
    codeHint: "12 hoặc 14 số",
  },
  {
    id: "mobifone",
    apiCode: "MOBIFONE",
    name: "Mobifone",
    color: "text-sky-600",
    serialLengths: [15],
    codeLengths: [12],
    serialHint: "15 số",
    codeHint: "12 số",
  },
  {
    id: "garena",
    apiCode: "GARENA",
    name: "Garena",
    color: "text-rose-600",
    serialLengths: [9],
    codeLengths: [9],
    serialHint: "9 số",
    codeHint: "9 số",
  },
  {
    id: "zing",
    apiCode: "ZING",
    name: "Zing",
    color: "text-orange-600",
    serialLengths: [9, 10, 12],
    codeLengths: [9, 10, 12],
    serialHint: "9 - 12 ký tự",
    codeHint: "9 - 12 ký tự",
  },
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

  // Nội dung chuyển khoản SePay tự động của user hiện tại
  const sepayContent = useMemo(() => {
    return profile?.transfer_code || profile?.recharge_code || "VAK000";
  }, [profile]);

  const sepayQrUrl = useMemo(() => {
    return `https://qr.sepay.vn/img?acc=${BANK_INFO.accountNumber}&bank=${
      BANK_INFO.bankShort
    }&amount=&des=${encodeURIComponent(sepayContent)}`;
  }, [sepayContent]);

  // Gửi thẻ cào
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

  // Mở modal mua hàng
  const openProductModal = (prod: Product) => {
    setActiveProduct(prod);
    setQuantity(1);
    setDiscountCode("");
    setBoostUsername("");
    setBoostPassword("");
    setBoostNote("");
    setPurchaseResult(null);
  };

  // Thanh toán sản phẩm / dịch vụ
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
  const selectedCategoryObj = categories.find(
    (c) => c.id === selectedCategory
  );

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

  // Lấy Logo Shop & Banner từ cột value của bảng shop_settings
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

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        darkMode
          ? "bg-slate-950 text-slate-100"
          : "bg-[#F8F9FA] text-slate-800"
      } font-sans antialiased pb-14`}
    >
      {/* 1. HEADER TINH GỌN */}
      <header
        className={`sticky top-0 z-40 border-b shadow-sm transition-colors ${
          darkMode
            ? "bg-slate-900 border-slate-800"
            : "bg-white border-slate-100"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          {/* Logo lấy từ cột value (shop_logo) trong DB */}
          <Link
            to="/"
            onClick={() => setSelectedCategory("all")}
            className="flex items-center gap-2.5 group"
          >
            {shopLogoUrl ? (
              <img
                src={shopLogoUrl}
                alt="DICHVUROBLOX4.STORE"
                className="h-10 sm:h-11 w-auto max-w-[210px] object-contain rounded-lg transition-transform duration-200 group-hover:scale-105"
              />
            ) : (
              <div className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FF512F] via-[#F97316] to-[#E11D48] shadow-md shadow-orange-500/20 flex items-center gap-1.5 border border-amber-300/60">
                <Flame className="w-5 h-5 text-amber-200 fill-amber-200" />
                <span className="font-black text-sm sm:text-lg tracking-tight text-white drop-shadow">
                  DICHVUROBLOX4.STORE
                </span>
              </div>
            )}
          </Link>

          {/* Cụm Nạp tiền + Darkmode + User bên phải */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setTopupModalStep("method")}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#F43F5E] hover:from-[#DB2777] hover:to-[#E11D48] text-white text-xs sm:text-sm font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span>Nạp tiền</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              title="Đổi giao diện Sáng / Tối"
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition-colors ${
                darkMode
                  ? "bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700"
                  : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200"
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
                  className={`flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border transition-all ${
                    darkMode
                      ? "bg-slate-800 border-slate-700 hover:border-slate-600"
                      : "bg-white border-slate-200 hover:border-slate-300 shadow-xs"
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-orange-500 to-rose-500 text-white font-bold text-xs flex items-center justify-center uppercase overflow-hidden">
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
                    <span className="text-xs font-bold truncate max-w-[95px]">
                      {profile?.display_name ||
                        profile?.username ||
                        user.email?.split("@")[0]}
                    </span>
                    <span className="text-[11px] font-extrabold text-rose-500">
                      {formatMoney(profile?.balance)}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showUserMenu && (
                  <div
                    className={`absolute right-0 mt-2 w-56 rounded-2xl shadow-xl border py-2 z-50 ${
                      darkMode
                        ? "bg-slate-900 border-slate-800"
                        : "bg-white border-slate-100"
                    }`}
                  >
                    <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-xs text-slate-400">Số dư hiện tại</p>
                      <p className="text-sm font-black text-rose-500">
                        {formatMoney(profile?.balance)}
                      </p>
                      {profile?.transfer_code && (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Mã nạp:{" "}
                          <span className="font-bold text-orange-500">
                            {profile.transfer_code}
                          </span>
                        </p>
                      )}
                    </div>

                    {(isAdmin || isCtv) && (
                      <Link
                        to="/admin"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {isAdmin ? "Trang Quản Trị Admin" : "Trang Cộng Tác Viên"}
                        </span>
                      </Link>
                    )}

                    <Link
                      to="/tai-khoan"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      <span>Thông tin tài khoản</span>
                    </Link>

                    <Link
                      to="/lich-su-mua"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <History className="w-4 h-4 text-slate-400" />
                      <span>Lịch sử mua hàng</span>
                    </Link>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-800 mt-1 border-t border-slate-100 dark:border-slate-800"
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
                className="px-4 py-1.5 rounded-full bg-slate-900 dark:bg-orange-600 text-white text-xs sm:text-sm font-bold hover:opacity-90 transition-opacity"
              >
                Đăng nhập
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-5 space-y-6">
        {/* NẾU ĐANG BẤM VÀO 1 DANH MỤC CỤ THỂ */}
        {selectedCategory !== "all" && selectedCategoryObj ? (
          <section className="space-y-5">
            {/* Thanh tiêu đề Danh mục */}
            <div
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs ${
                darkMode
                  ? "bg-slate-900 border-slate-800"
                  : "bg-white border-slate-100"
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại</span>
                </button>
                <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-slate-500">
                  DANH MỤC
                </span>
              </div>

              <h1 className="text-base sm:text-xl font-black uppercase text-rose-600 tracking-tight">
                {selectedCategoryObj.name}
              </h1>
            </div>

            {/* Danh sách sản phẩm trong danh mục hoặc thông báo Đang hết hàng */}
            {filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredProducts.map((prod) => {
                  const displayImg =
                    prod.image_url || selectedCategoryObj.image_url || "";
                  return (
                    <div
                      key={prod.id}
                      className={`group rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${
                        darkMode
                          ? "bg-slate-900 border-slate-800 hover:border-orange-500/60"
                          : "bg-white border-slate-100 hover:border-orange-300 shadow-xs"
                      }`}
                    >
                      <div>
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                          {displayImg && (
                            <img
                              src={displayImg}
                              alt={prod.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          )}
                          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-extrabold tracking-wide backdrop-blur-xs">
                            {getDvrCode(prod.id)}
                          </span>
                        </div>

                        <div className="p-3.5 space-y-2">
                          <h3 className="font-extrabold text-xs sm:text-sm uppercase line-clamp-2 min-h-[2.5rem]">
                            {prod.name}
                          </h3>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-base font-black text-rose-600">
                              {formatMoney(prod.price)}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400">
                              Còn: {prod.stock}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="px-3.5 pb-3.5">
                        <button
                          type="button"
                          onClick={() => openProductModal(prod)}
                          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] hover:from-[#E11D48] hover:to-[#EA580C] text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all active:scale-95 cursor-pointer"
                        >
                          Múc bằng ngay
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Khung thông báo Đang hết hàng khi danh mục trống */
              <div
                className={`rounded-3xl border py-14 px-6 text-center max-w-xl mx-auto shadow-xs ${
                  darkMode
                    ? "bg-slate-900 border-slate-800"
                    : "bg-white border-slate-100"
                }`}
              >
                <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center mx-auto mb-4">
                  <PackageX className="w-9 h-9" />
                </div>
                <h2 className="text-lg sm:text-xl font-black mb-1.5">
                  Đang hết hàng
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-6 leading-relaxed">
                  Danh mục này tạm thời hết tài khoản. Shop đang cập nhật thêm,
                  bạn quay lại sau nhé!
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-xs sm:text-sm font-extrabold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                  Xem danh mục khác
                </button>
              </div>
            )}
          </section>
        ) : (
          /* TRANG CHỦ CHÍNH */
          <>
            {/* 2. HERO 2 CỘT: BANNER (TRÁI) + NẠP THẺ & CHUYỂN KHOẢN (PHẢI) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Cột trái: Banner lấy từ cột value của hero_banner trong DB */}
              <div
                className={`lg:col-span-7 rounded-2xl overflow-hidden border flex flex-col justify-between shadow-xs ${
                  darkMode
                    ? "bg-slate-900 border-slate-800"
                    : "bg-white border-slate-100"
                }`}
              >
                <div className="relative flex-1 min-h-[240px] sm:min-h-[290px] w-full bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 flex items-center justify-center overflow-hidden">
                  {heroBannerImg ? (
                    <img
                      src={heroBannerImg}
                      alt="DICHVUROBLOX4.STORE Banner"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="px-6 py-10 text-center space-y-3 select-none">
                      <span className="inline-block px-3.5 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] sm:text-xs font-black uppercase tracking-wider shadow">
                        SHOP ROBLOX - UY TÍN SỐ 1 VN
                      </span>
                      <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-white tracking-tight drop-shadow-[0_2px_18px_rgba(255,255,255,0.28)]">
                        DICHVUROBLOX4.STORE
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-200 font-medium max-w-md mx-auto">
                        Hệ thống bán Acc Roblox &amp; Cày Thuê tự động 24/7 -
                        Bảo hành uy tín
                      </p>
                    </div>
                  )}
                </div>

                {/* Thanh cam kết dưới đáy Banner */}
                <div
                  className={`px-4 py-2.5 flex items-center justify-between text-xs border-t ${
                    darkMode
                      ? "bg-slate-900 border-slate-800 text-slate-300"
                      : "bg-white border-slate-100 text-slate-600"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-orange-600">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Giao dịch tự động 24/7 • Bảo hành 100%</span>
                  </div>
                  <span className="text-slate-400 font-medium hidden sm:inline">
                    dichvuroblox4.store
                  </span>
                </div>
              </div>

              {/* Cột phải: Khung Nạp Thẻ Nhanh + Chuyển Khoản */}
              <div
                className={`lg:col-span-5 rounded-2xl border p-4 sm:p-5 flex flex-col justify-between shadow-xs ${
                  darkMode
                    ? "bg-slate-900 border-slate-800"
                    : "bg-white border-slate-100"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
                        <CreditCard className="w-4 h-4" />
                      </span>
                      <div>
                        <h2 className="text-sm font-black uppercase">
                          NẠP THẺ CÀO
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          Tự động 1 - 3 phút • Nhận 80% giá trị
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTopupModalStep("bank")}
                      className="text-xs font-bold text-rose-500 hover:underline cursor-pointer"
                    >
                      Nạp Bank QR →
                    </button>
                  </div>

                  <form onSubmit={handleCardDeposit} className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={selectedCardId}
                        onChange={(e) => setSelectedCardId(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs font-bold outline-none focus:border-orange-500 ${
                          darkMode
                            ? "bg-slate-800 border-slate-700"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        {CARD_TYPES.map((c) => (
                          <option key={c.id} value={c.id}>
                            Thẻ {c.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={cardAmount}
                        onChange={(e) => setCardAmount(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs font-bold outline-none focus:border-orange-500 ${
                          darkMode
                            ? "bg-slate-800 border-slate-700"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <option value="">-- Chọn mệnh giá --</option>
                        {CARD_AMOUNTS.map((amt) => (
                          <option key={amt} value={amt}>
                            {amt.toLocaleString("vi-VN")}đ
                          </option>
                        ))}
                      </select>
                    </div>

                    <input
                      type="text"
                      placeholder="Nhập mã thẻ (PIN)..."
                      value={cardPin}
                      onChange={(e) => setCardPin(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-orange-500 ${
                        darkMode
                          ? "bg-slate-800 border-slate-700"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    />

                    <input
                      type="text"
                      placeholder="Nhập số Seri thẻ..."
                      value={cardSerial}
                      onChange={(e) => setCardSerial(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-orange-500 ${
                        darkMode
                          ? "bg-slate-800 border-slate-700"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    />

                    <button
                      type="submit"
                      disabled={submittingCard}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] hover:opacity-95 text-white text-xs font-extrabold uppercase tracking-wide shadow-sm transition-all cursor-pointer disabled:opacity-60"
                    >
                      {submittingCard ? "Đang gửi thẻ..." : "Nạp Thẻ Ngay"}
                    </button>
                  </form>
                </div>

                {/* Khung bấm nhanh Chuyển Khoản */}
                <button
                  type="button"
                  onClick={() => setTopupModalStep("bank")}
                  className={`mt-3 w-full rounded-xl border p-2.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                    darkMode
                      ? "bg-slate-800/70 border-slate-700 hover:border-orange-500/60"
                      : "bg-orange-50/70 border-orange-200/80 hover:border-orange-400"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-black text-xs flex items-center justify-center">
                      MB
                    </div>
                    <div>
                      <p className="text-xs font-extrabold">
                        CHUYỂN KHOẢN NGÂN HÀNG
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        MB Bank • QR Auto 24/7 (Cộng tiền sau 10s)
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-orange-500" />
                </button>
              </div>
            </section>

            {/* 3. THANH CHẠY GIAO DỊCH MỚI */}
            {recentPurchases.length > 0 && (
              <section
                className={`rounded-2xl border px-4 py-2.5 flex items-center gap-3 overflow-hidden shadow-xs ${
                  darkMode
                    ? "bg-slate-900 border-slate-800"
                    : "bg-white border-slate-100"
                }`}
              >
                <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-black uppercase">
                  <Zap className="w-3.5 h-3.5 fill-white" />
                  Giao dịch mới
                </span>
                <div className="flex-1 overflow-x-auto no-scrollbar flex items-center gap-6 whitespace-nowrap text-xs">
                  {recentPurchases.map((item, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5">
                      <span className="font-bold text-orange-500">
                        {item.display_name || "Khách hàng"}
                      </span>
                      <span className="text-slate-400">vừa mua</span>
                      <span className="font-bold">{item.product_name}</span>
                      <span className="font-extrabold text-rose-500">
                        ({formatMoney(item.price)})
                      </span>
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* 4. KHỐI SĂN SALE GIẢM GIÁ */}
            {saleProducts.length > 0 && (
              <section className="rounded-2xl bg-gradient-to-r from-[#F97316] via-[#FB7185] to-[#E11D48] p-4 sm:p-5 text-white shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Flame className="w-6 h-6 text-amber-200 fill-amber-200 animate-pulse" />
                    <h2 className="text-base sm:text-lg font-black uppercase tracking-tight">
                      Săn Sale Giảm Giá Nha Anh Em
                    </h2>
                  </div>
                  <div className="px-3 py-1 rounded-xl bg-white text-rose-600 text-xs font-black shadow-xs">
                    00:00 - 23:59 • Đang diễn ra
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {saleProducts.map((prod) => (
                    <div
                      key={prod.id}
                      onClick={() => openProductModal(prod)}
                      className="rounded-xl bg-white text-slate-800 overflow-hidden shadow-sm hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                          {prod.image_url && (
                            <img
                              src={prod.image_url}
                              alt={prod.name}
                              className="w-full h-full object-cover"
                            />
                          )}
                          <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                            HOT SALE
                          </span>
                        </div>
                        <div className="p-2.5">
                          <p className="text-xs font-extrabold line-clamp-1 uppercase">
                            {prod.name}
                          </p>
                          <p className="text-sm font-black text-rose-600 mt-1">
                            {formatMoney(prod.price)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 5. DANH MỤC GAME & DỊCH VỤ (ĐÃ CẬP NHẬT GIỐNG ẢNH 2) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-orange-500 to-rose-600" />
                  <h2 className="text-base sm:text-lg font-black uppercase tracking-tight">
                    Danh Mục Game &amp; Dịch Vụ
                  </h2>
                </div>
                <span className="text-xs font-semibold text-slate-400">
                  {categories.length} danh mục
                </span>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {categories.map((cat) => {
                    // Lọc các sản phẩm thuộc danh mục này để tính số lượng & giá
                    const catProds = products.filter((p) => {
                      const prodCat = (p.category || "").trim().toLowerCase();
                      return (
                        prodCat === cat.name.trim().toLowerCase() ||
                        prodCat === cat.slug.trim().toLowerCase()
                      );
                    });

                    // Tổng số nick còn hàng
                    const totalStock = catProds.reduce(
                      (sum, p) => sum + (Number(p.stock) || 0),
                      0
                    );

                    // Tổng số đã bán (cộng từ cột sold_count nếu có + đơn giao dịch gần đây)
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

                    // Giá bán thấp nhất trong danh mục & giá gốc gạch ngang
                    const cheapestProd = [...catProds].sort(
                      (a, b) => a.price - b.price
                    )[0];
                    const price = cheapestProd?.price || 0;
                    const originalPrice =
                      Number((cheapestProd as any)?.original_price) ||
                      (price > 0 ? price * 2 : 0);
                    const discountPercent =
                      originalPrice > price && price > 0
                        ? Math.round(
                            ((originalPrice - price) / originalPrice) * 100
                          )
                        : 50;

                    return (
                      <div
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`group rounded-2xl border overflow-hidden cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-orange-500/15 ${
                          darkMode
                            ? "bg-slate-900 border-slate-800 hover:border-orange-500"
                            : "bg-white border-slate-100 hover:border-orange-400 shadow-xs"
                        }`}
                      >
                        {/* Khung ảnh + huy hiệu giảm giá -50% */}
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                          {price > 0 && (
                            <span className="absolute top-2.5 left-2.5 z-10 rounded-full bg-gradient-to-r from-[#FF512F] to-[#F97316] px-2.5 py-0.5 text-xs font-extrabold text-white shadow-sm">
                              -{discountPercent}%
                            </span>
                          )}
                          {cat.image_url && (
                            <img
                              src={cat.image_url}
                              alt={cat.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          )}
                        </div>

                        {/* Phần thông tin giống Ảnh 2 */}
                        <div className="p-3.5 space-y-2">
                          {/* 2 pill: Còn ... & Đã múc ... */}
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-400">
                              <Package className="w-3.5 h-3.5" />
                              <span>
                                Còn {totalStock.toLocaleString("vi-VN")}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 dark:bg-blue-950/60 px-2.5 py-0.5 text-blue-700 dark:text-blue-400">
                              <ShoppingCart className="w-3.5 h-3.5" />
                              <span>
                                Đã múc {totalSold.toLocaleString("vi-VN")}
                              </span>
                            </span>
                          </div>

                          {/* Tên danh mục */}
                          <h3 className="font-extrabold text-sm sm:text-base uppercase line-clamp-2 leading-snug group-hover:text-orange-600 transition-colors">
                            {cat.name}
                          </h3>

                          {/* Giá đỏ + Giá gốc gạch ngang */}
                          {price > 0 ? (
                            <div className="flex items-baseline gap-2 pt-0.5">
                              <span className="text-base font-black text-rose-600">
                                {formatMoney(price)}
                              </span>
                              {originalPrice > price && (
                                <span className="text-xs font-semibold text-slate-400 line-through">
                                  {formatMoney(originalPrice)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs font-medium text-slate-400 pt-0.5">
                              Đang cập nhật giá
                            </p>
                          )}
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

      {/* =========================================================
          HỆ THỐNG 3 MODAL NẠP TIỀN (CHỌN PHƯƠNG THỨC / THẺ / BANK)
         ========================================================= */}
      {topupModalStep !== "none" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          {/* MODAL 1: CHỌN PHƯƠNG THỨC NẠP TIỀN */}
          {topupModalStep === "method" && (
            <div
              className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4 ${
                darkMode
                  ? "bg-slate-900 border-slate-800 text-slate-100"
                  : "bg-white border-slate-100 text-slate-800"
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black uppercase">
                  Chọn phương thức nạp tiền
                </h3>
                <button
                  type="button"
                  onClick={() => setTopupModalStep("none")}
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setTopupModalStep("card")}
                  className={`w-full p-4 rounded-2xl border flex items-center justify-between text-left transition-all cursor-pointer ${
                    darkMode
                      ? "bg-slate-800/60 border-slate-700 hover:border-orange-500"
                      : "bg-slate-50 border-slate-200 hover:border-orange-400 hover:bg-orange-50/40"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
                      <CreditCard className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm">
                        Nạp thẻ cào (Card)
                      </p>
                      <p className="text-xs text-slate-400">
                        Viettel, Vina, Mobi, Garena, Zing (Tự động 24/7)
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => setTopupModalStep("bank")}
                  className={`w-full p-4 rounded-2xl border flex items-center justify-between text-left transition-all cursor-pointer ${
                    darkMode
                      ? "bg-slate-800/60 border-slate-700 hover:border-blue-500"
                      : "bg-slate-50 border-slate-200 hover:border-blue-400 hover:bg-blue-50/40"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm">
                        Ngân Hàng (Bank ATM)
                      </p>
                      <p className="text-xs text-slate-400">
                        MB Bank QR tự động • Nhận 100% giá trị
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400" />
                </button>
              </div>
            </div>
          )}

          {/* MODAL 2: NẠP THẺ CÀO */}
          {topupModalStep === "card" && (
            <div
              className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4 ${
                darkMode
                  ? "bg-slate-900 border-slate-800 text-slate-100"
                  : "bg-white border-slate-100 text-slate-800"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTopupModalStep("method")}
                    className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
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
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCardDeposit} className="space-y-3">
                <div>
                  <label className="text-xs font-bold block mb-1.5">
                    Chọn loại thẻ
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {CARD_TYPES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCardId(c.id)}
                        className={`py-2 px-2 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                          selectedCardId === c.id
                            ? "border-orange-500 bg-orange-50 text-orange-600 dark:bg-orange-950/40"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1.5">
                    Chọn mệnh giá (Sai mệnh giá mất thẻ)
                  </label>
                  <select
                    value={cardAmount}
                    onChange={(e) => setCardAmount(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-xs font-bold outline-none focus:border-orange-500 ${
                      darkMode
                        ? "bg-slate-800 border-slate-700"
                        : "bg-slate-50 border-slate-200"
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
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Mã thẻ</label>
                  <input
                    type="text"
                    placeholder="Nhập mã số sau lớp bạc..."
                    value={cardPin}
                    onChange={(e) => setCardPin(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-xs outline-none focus:border-orange-500 ${
                      darkMode
                        ? "bg-slate-800 border-slate-700"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  />
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Số Seri</label>
                  <input
                    type="text"
                    placeholder="Nhập số seri in trên thẻ..."
                    value={cardSerial}
                    onChange={(e) => setCardSerial(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-xs outline-none focus:border-orange-500 ${
                      darkMode
                        ? "bg-slate-800 border-slate-700"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingCard}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-xs font-black uppercase shadow-md hover:opacity-95 transition-opacity cursor-pointer"
                >
                  {submittingCard ? "Đang xử lý..." : "Nạp Thẻ Ngay"}
                </button>
              </form>

              <div className="text-center pt-1">
                <Link
                  to="/lich-su-nap"
                  onClick={() => setTopupModalStep("none")}
                  className="text-xs font-semibold text-orange-500 hover:underline"
                >
                  Xem danh sách nạp thẻ tại đây (click)
                </Link>
              </div>
            </div>
          )}

          {/* MODAL 3: NGÂN HÀNG (BANK ATM) - TỰ ĐỘNG */}
          {topupModalStep === "bank" && (
            <div
              className={`w-full max-w-lg rounded-3xl border p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto ${
                darkMode
                  ? "bg-slate-900 border-slate-800 text-slate-100"
                  : "bg-white border-slate-100 text-slate-800"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTopupModalStep("method")}
                    className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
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
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-col items-center">
                  <img
                    src={sepayQrUrl}
                    alt="QR Chuyển Khoản MB Bank"
                    className="w-44 h-44 object-contain"
                  />
                  <span className="text-[11px] font-bold text-slate-500 mt-1">
                    Quét mã QR bằng App Ngân Hàng
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                    <p className="text-slate-400 text-[11px]">Ngân hàng</p>
                    <p className="font-extrabold text-blue-600">
                      {BANK_INFO.bankFullName}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 text-[11px]">Số tài khoản</p>
                      <p className="font-black text-sm">
                        {BANK_INFO.accountNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(BANK_INFO.accountNumber, "Số tài khoản")
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-orange-500 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedField === "Số tài khoản" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copy</span>
                    </button>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                    <p className="text-slate-400 text-[11px]">Chủ tài khoản</p>
                    <p className="font-extrabold">{BANK_INFO.accountHolder}</p>
                  </div>
                </div>
              </div>

              {/* Nội dung chuyển khoản bắt buộc */}
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-rose-600 uppercase">
                    Nội dung chuyển khoản (Bắt buộc)
                  </p>
                  <p className="text-base font-black text-rose-600 tracking-wide">
                    {sepayContent}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(sepayContent, "Nội dung chuyển khoản")
                  }
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedField === "Nội dung chuyển khoản" ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>Copy</span>
                </button>
              </div>

              <div className="rounded-2xl bg-amber-50/80 dark:bg-slate-800 p-3.5 text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                <p className="font-extrabold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <Info className="w-4 h-4" />
                  <span>Lưu ý nạp tự động:</span>
                </p>
                <p>
                  • Hệ thống cộng tiền tự động sau 10 - 30 giây khi ghi đúng nội
                  dung <b>{sepayContent}</b>.
                </p>
                <p>• Nạp tối thiểu 2.000đ. Chuyển sai nội dung liên hệ Admin.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          MODAL CHI TIẾT & THANH TOÁN SẢN PHẨM / DỊCH VỤ
         ========================================================= */}
      {activeProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-slate-100"
                : "bg-white border-slate-100 text-slate-800"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-extrabold uppercase text-orange-500">
                  {activeProduct.category} • {getDvrCode(activeProduct.id)}
                </span>
                <h3 className="text-base font-black uppercase mt-0.5">
                  {activeProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeProduct.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl leading-relaxed">
                {activeProduct.description}
              </p>
            )}

            {purchaseResult ? (
              <div className="space-y-3 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <div className="flex items-center gap-2 text-emerald-600 font-black text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Thanh toán thành công!</span>
                </div>
                <p className="text-xs">
                  Mã đơn hàng:{" "}
                  <b className="text-orange-600">{purchaseResult.order_code}</b>
                </p>

                {purchaseResult.account_infos &&
                  purchaseResult.account_infos.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold">
                        Thông tin tài khoản nhận được:
                      </p>
                      {purchaseResult.account_infos.map((acc, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border text-xs font-mono flex items-center justify-between gap-2"
                        >
                          <span className="break-all">{acc}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(acc, "Tài khoản")}
                            className="shrink-0 px-2 py-1 rounded bg-orange-500 text-white text-[11px] font-bold"
                          >
                            Copy
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                {purchaseResult.is_boost && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Đơn cày thuê đã được ghi nhận. Bạn có thể theo dõi tiến độ
                    trong mục Lịch sử mua hàng.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setActiveProduct(null)}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            ) : (
              <form onSubmit={handlePurchase} className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                  <span className="text-xs font-bold">Giá bán:</span>
                  <span className="text-lg font-black text-rose-600">
                    {formatMoney(activeProduct.price)}
                  </span>
                </div>

                {activeProduct.product_type === "boost" ? (
                  <>
                    <div>
                      <label className="text-xs font-bold block mb-1">
                        Tài khoản Roblox
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Nhập username Roblox..."
                        value={boostUsername}
                        onChange={(e) => setBoostUsername(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-orange-500 ${
                          darkMode
                            ? "bg-slate-800 border-slate-700"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold block mb-1">
                        Mật khẩu Roblox
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Nhập mật khẩu Roblox..."
                        value={boostPassword}
                        onChange={(e) => setBoostPassword(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-orange-500 ${
                          darkMode
                            ? "bg-slate-800 border-slate-700"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold block mb-1">
                        Ghi chú cho Admin (tùy chọn)
                      </label>
                      <input
                        type="text"
                        placeholder="Ví dụ: Đã tắt xác minh 2 bước..."
                        value={boostNote}
                        onChange={(e) => setBoostNote(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-orange-500 ${
                          darkMode
                            ? "bg-slate-800 border-slate-700"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-xs font-bold block mb-1">
                          Số lượng
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, activeProduct.stock)}
                          value={quantity}
                          onChange={(e) =>
                            setQuantity(Math.max(1, Number(e.target.value)))
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs font-bold outline-none focus:border-orange-500 ${
                            darkMode
                              ? "bg-slate-800 border-slate-700"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold block mb-1">
                          Mã giảm giá
                        </label>
                        <input
                          type="text"
                          placeholder="Nhập mã (nếu có)"
                          value={discountCode}
                          onChange={(e) => setDiscountCode(e.target.value)}
                          className={`w-full rounded-xl border px-3 py-2 text-xs uppercase outline-none focus:border-orange-500 ${
                            darkMode
                              ? "bg-slate-800 border-slate-700"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        />
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={isPurchasing || activeProduct.stock <= 0}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-xs sm:text-sm font-black uppercase shadow-md hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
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
