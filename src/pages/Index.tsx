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
  Package,
  Home,
  Sparkles,
  CreditCard,
  Copy,
  Check,
  ShoppingBag,
  Tag,
  Shield,
  Headphones,
  CheckCircle2,
  Info,
  AlertCircle,
  ArrowLeft,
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

// Tạo mã #DVR + 5 số cố định theo từng sản phẩm
function getDvrCode(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) % 90000;
  }
  const fiveDigits = Math.abs(hash) + 10000;
  return `#DVR${fiveDigits}`;
}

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

  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    window.scrollTo({ top: 0, behavior: "smooth" });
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

    const currentCard =
      CARD_TYPES.find((c) => c.id === selectedCardId) || CARD_TYPES[0];
    const denom = Number(cardAmount);

    if (!denom) {
      toast.error("Vui lòng chọn đúng mệnh giá thẻ!");
      return;
    }

    const cleanSerial = cardSerial.trim();
    const cleanPin = cardPin.trim();

    if (!cleanSerial) {
      toast.error("Vui lòng nhập số Seri!");
      return;
    }
    if (!cleanPin) {
      toast.error("Vui lòng nhập Mã thẻ!");
      return;
    }

    if (selectedCardId !== "zing") {
      const serialDigits = cleanSerial.replace(/\D/g, "");
      const codeDigits = cleanPin.replace(/\D/g, "");
      if (!currentCard.serialLengths.includes(serialDigits.length)) {
        toast.error(
          `Số Seri ${currentCard.name} phải có ${currentCard.serialHint}`
        );
        return;
      }
      if (!currentCard.codeLengths.includes(codeDigits.length)) {
        toast.error(`Mã thẻ ${currentCard.name} phải có ${currentCard.codeHint}`);
        return;
      }
    }

    setSubmittingCard(true);
    try {
      const activeApi = shopSettings.charge_card_api || "gachthefast";
      const { data: insertData, error: insertError } = await supabase
        .from("topup_requests")
        .insert({
          user_id: user.id,
          amount: denom,
          method: `Thẻ cào ${currentCard.name}`,
          note: `API: ${
            activeApi === "thesieure" ? "thesieure.com" : "muathetot.vn"
          } | Seri: ${cleanSerial} | Mã: ${cleanPin} | Mệnh giá: ${denom.toLocaleString(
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
          telco: currentCard.apiCode,
          code: cleanPin,
          serial: cleanSerial,
          amount: denom,
          user_id: user.id,
          topup_request_id: insertData.id,
        },
      });

      toast.success(
        "Đã gửi thẻ cào! Thẻ đang được xử lý tự động, vui lòng chờ 1-3 phút."
      );
      setCardPin("");
      setCardSerial("");
    } catch (err: any) {
      toast.error(err?.message || "Gửi thẻ thất bại, vui lòng thử lại sau.");
    } finally {
      setSubmittingCard(false);
    }
  };

  const openProductModal = (product: Product) => {
    setActiveProduct(product);
    setQuantity(1);
    setDiscountCode("");
    setBoostUsername("");
    setBoostPassword("");
    setBoostNote("");
    setPurchaseResult(null);
  };

  const handleCheckout = async (e: React.FormEvent) => {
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

  const saleProducts = products
    .filter((p) => p.product_type === "boost" || p.stock > 0 || p.account_availability === "pre_order")
    .slice(0, 5);

  const selectedCategoryObj = categories.find((c) => c.id === selectedCategory);

  // Lọc sản phẩm thuộc danh mục đang chọn và còn hàng (hoặc cày thuê / đặt trước)
  const categoryProducts = useMemo(() => {
    if (selectedCategory === "all" || !selectedCategoryObj) return [];
    const targetName = selectedCategoryObj.name.trim().toLowerCase();
    const targetSlug = selectedCategoryObj.slug.trim().toLowerCase();

    return products.filter((p) => {
      const prodCat = (p.category || "").trim().toLowerCase();
      const matchCat = prodCat === targetName || prodCat === targetSlug;
      const isAvailable =
        p.product_type === "boost" ||
        p.account_availability === "pre_order" ||
        p.stock > 0;
      return matchCat && isAvailable;
    });
  }, [products, selectedCategory, selectedCategoryObj]);

  const heroBannerImg =
    shopSettings.hero_banner ||
    shopSettings.banner_url ||
    "https://images.unsplash.com/photo-1614680376593-902f74cf0d41?q=80&w=1400&auto=format&fit=crop";

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-[#F8F9FA] text-slate-800"
      } font-sans antialiased pb-16`}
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
          {/* Logo thương hiệu dichvuroblox4.store bên trái */}
          <Link
            to="/"
            onClick={() => handleSelectCategory("all")}
            className="flex items-center gap-2.5 group"
          >
            <div className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FF512F] via-[#F97316] to-[#E11D48] shadow-md shadow-orange-500/20 flex items-center gap-1.5 border border-amber-300/60">
              <Flame className="w-5 h-5 text-amber-200 fill-amber-200" />
              <span className="font-black text-sm sm:text-lg tracking-tight text-white drop-shadow">
                DICHVUROBLOX4.STORE
              </span>
            </div>
          </Link>

          {/* Cụm Nạp tiền (Chỉ mở khi bấm chuột) + Darkmode + User bên phải */}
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
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#FF512F] to-[#F97316] p-0.5 shadow-sm overflow-hidden">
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
                    <span className="text-xs font-bold max-w-[115px] truncate">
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
                    className={`absolute right-0 mt-2 w-60 rounded-2xl shadow-xl border p-2 z-50 ${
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

                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#DC2626] bg-red-50/70 hover:bg-red-100/70 mb-1 transition"
                      >
                        <Shield className="w-4 h-4" />
                        Trang Quản Trị (Admin)
                      </Link>
                    )}

                    {isCtv && !isAdmin && (
                      <Link
                        to="/ctv"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#EA580C] bg-orange-50/70 hover:bg-orange-100/70 mb-1 transition"
                      >
                        <Headphones className="w-4 h-4" />
                        Trang Cộng Tác Viên
                      </Link>
                    )}

                    <Link
                      to="/lich-su-mua"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-orange-50 hover:text-[#EA580C] dark:hover:bg-slate-800 transition"
                    >
                      <History className="w-4 h-4 text-[#F97316]" />
                      Lịch sử mua nick
                    </Link>
                    <Link
                      to="/lich-su-cay-thue"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-orange-50 hover:text-[#EA580C] dark:hover:bg-slate-800 transition"
                    >
                      <Flame className="w-4 h-4 text-[#F97316]" />
                      Lịch sử cày thuê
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
                to="/dang-nhap"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-[#EA580C] hover:bg-orange-100 text-xs sm:text-sm font-bold transition"
              >
                <User className="w-4 h-4" />
                <span>Đăng nhập</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* NẾU ĐANG BẤM VÀO 1 DANH MỤC -> HIỂN THỊ GIAO DIỆN DANH MỤC (ẢNH 1 & 2) */}
      {/* ===================================================================== */}
      {selectedCategory !== "all" && selectedCategoryObj ? (
        <main className="max-w-7xl mx-auto px-4 pt-6 space-y-6">
          {/* Thanh tiêu đề Danh Mục: Trái "DANH MỤC" | Phải Tên Danh Mục màu đỏ */}
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => handleSelectCategory("all")}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold uppercase tracking-wide hover:text-[#EA580C] transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>DANH MỤC</span>
            </button>

            <h1 className="text-sm sm:text-lg font-black uppercase tracking-tight text-[#DC2626] text-right">
              {selectedCategoryObj.name}
            </h1>
          </div>

          {/* Kiểm tra danh mục có sản phẩm đang có hàng hay không */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5">
              {[...Array(8)].map((_, idx) => (
                <div
                  key={idx}
                  className="h-64 rounded-2xl bg-white dark:bg-slate-900 animate-pulse border border-slate-100 dark:border-slate-800"
                />
              ))}
            </div>
          ) : categoryProducts.length > 0 ? (
            /* ẢNH 1: DANH MỤC CÓ HÀNG -> HIỆN LƯỚI SẢN PHẨM KÈM MÃ #DVRxxxxx */
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5">
              {categoryProducts.map((product) => {
                const isBoost = product.product_type === "boost";
                const dvrCode = getDvrCode(product.id);

                return (
                  <div
                    key={product.id}
                    onClick={() => openProductModal(product)}
                    className={`group cursor-pointer rounded-2xl overflow-hidden border transition-all duration-200 hover:-translate-y-1 hover:border-[#FF512F] hover:shadow-lg ${
                      darkMode
                        ? "bg-slate-900 border-slate-800"
                        : "bg-white border-slate-200/80 shadow-xs"
                    }`}
                  >
                    {/* Ảnh sản phẩm + Mã số #DVR + 5 số ở góc trên bên trái */}
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                      <img
                        src={
                          product.image_url ||
                          selectedCategoryObj.image_url ||
                          "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=600&auto=format&fit=crop"
                        }
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md bg-slate-900/85 text-white text-[11px] font-extrabold tracking-wide shadow">
                        {dvrCode}
                      </span>
                    </div>

                    {/* Thông tin tên, giá đỏ & nút Múc bằng ngay full chiều ngang */}
                    <div className="p-3.5 space-y-2">
                      <h2 className="text-xs font-extrabold uppercase tracking-tight line-clamp-1 group-hover:text-[#EA580C] transition">
                        {product.name}
                      </h2>

                      <p className="text-base font-black text-[#DC2626]">
                        {formatMoney(product.price)}
                      </p>

                      <button
                        type="button"
                        className="w-full py-2 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] hover:opacity-95 text-white text-xs sm:text-sm font-extrabold shadow-xs transition cursor-pointer"
                      >
                        {isBoost ? "Đặt ngay" : "Múc bằng ngay"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ẢNH 2: DANH MỤC KHÔNG CÓ HÀNG -> HIỆN HỘP THÔNG BÁO ĐANG HẾT HÀNG */
            <div className="py-10 flex items-center justify-center">
              <div
                className={`w-full max-w-md rounded-3xl border p-8 sm:p-10 text-center shadow-sm ${
                  darkMode
                    ? "bg-slate-900 border-slate-800"
                    : "bg-white border-slate-100"
                }`}
              >
                <div className="w-16 h-16 rounded-full bg-[#FFF1EE] dark:bg-red-950/40 text-[#EF4444] mx-auto flex items-center justify-center">
                  <Package className="w-8 h-8 stroke-[2]" />
                </div>

                <h2 className="text-lg sm:text-xl font-extrabold mt-4">
                  Đang hết hàng
                </h2>

                <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed max-w-xs mx-auto">
                  Danh mục này tạm thời hết tài khoản. Shop đang cập nhật thêm,
                  bạn quay lại sau nhé!
                </p>

                <button
                  type="button"
                  onClick={() => handleSelectCategory("all")}
                  className="inline-flex items-center justify-center gap-2 mt-6 px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF512F] to-[#F97316] hover:opacity-95 text-white text-xs sm:text-sm font-bold shadow-md shadow-orange-500/25 transition active:scale-95 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>Xem danh mục khác</span>
                </button>
              </div>
            </div>
          )}
        </main>
      ) : (
        /* =================================================================== */
        /* TRANG CHỦ CHÍNH (KHÔNG HIỆN TẤT CẢ SẢN PHẨM TRÀN Ở DƯỚI DANH MỤC)   */
        /* =================================================================== */
        <main className="max-w-7xl mx-auto px-4 pt-5 space-y-5">
          {/* 2. HERO SECTION 2 CỘT (BANNER TRÁI + KHUNG NẠP THẺ PHẢI) */}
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
                    alt="dichvuroblox4.store Banner"
                    className="w-full h-full object-cover object-center"
                  />
                  {!shopSettings.hero_banner && !shopSettings.banner_url && (
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent flex flex-col items-center justify-center text-center p-4">
                      <span className="px-3 py-1 rounded-full bg-amber-400/95 text-red-900 font-extrabold text-[11px] sm:text-xs uppercase tracking-wider shadow mb-2">
                        SHOP ROBLOX - UY TÍN SỐ 1 VN
                      </span>
                      <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white drop-shadow-[0_4px_12px_rgba(220,38,38,0.85)]">
                        DICHVUROBLOX4.STORE
                      </h1>
                      <p className="text-xs sm:text-sm text-orange-100 font-medium mt-2 max-w-md">
                        {shopSettings.shop_description ||
                          "Hệ thống bán Acc Roblox & Cày Thuê tự động 24/7 - Bảo hành uy tín"}
                      </p>
                    </div>
                  )}
                </div>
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
                  <span className="hidden sm:inline text-slate-400 font-medium">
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
                    {CARD_TYPES.map((item) => {
                      const active = selectedCardId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedCardId(item.id)}
                          className={`py-2 px-1 rounded-lg border text-[11px] font-extrabold transition flex items-center justify-center ${
                            active
                              ? "border-[#FF512F] bg-orange-50/70 shadow-sm ring-1 ring-[#FF512F]/40"
                              : darkMode
                              ? "border-slate-700 bg-slate-800 hover:border-slate-600"
                              : "border-slate-200 bg-white hover:border-orange-200"
                          } ${item.color}`}
                        >
                          {item.name}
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
                            {Math.floor(amt * 0.8).toLocaleString("vi-VN")}đ)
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

                {/* Khu vực Chuyển Khoản -> Bấm mở thẳng Modal Bank */}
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
                    onClick={() => setTopupModalStep("bank")}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border transition cursor-pointer ${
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
                        Ngân Hàng MB Bank
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3. THANH CHẠY GIAO DỊCH MỚI */}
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
                        product_name: "Acc #DVR82903 Tộc V4 Full Gear",
                        product_category: "Blox Fruits",
                        price: 200000,
                        created_at: "",
                        avatar_url: null,
                      },
                      {
                        display_name: "Hoang***",
                        product_name: "Acc #DVR82905 100% Trái Lôi",
                        product_category: "Blox Fruits",
                        price: 50000,
                        created_at: "",
                        avatar_url: null,
                      },
                    ]
                ).map((item, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1.5">
                    <strong className="text-[#EA580C]">
                      {item.display_name || "Khách hàng"}
                    </strong>
                    <span className="text-slate-500">vừa mua</span>
                    <strong className="font-semibold">
                      {item.product_name}
                    </strong>
                    <span className="text-[#DC2626] font-bold">
                      ({formatMoney(item.price)})
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* 4. BANNER SĂN SALE GIẢM GIÁ NHA ANH EM + SẢN PHẨM SALE */}
          <section className="rounded-2xl overflow-hidden shadow-sm border border-pink-100 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="relative bg-gradient-to-r from-[#FBBF24] via-[#F97316] to-[#EC4899] px-5 py-4 overflow-hidden">
              <div className="absolute right-0 top-0 bottom-0 w-1/2 bg-gradient-to-l from-[#E11D48]/80 to-transparent skew-x-[-20deg] translate-x-10 pointer-events-none" />

              <div className="relative z-10">
                <div className="flex items-center gap-2 text-white font-extrabold italic text-base sm:text-xl drop-shadow-sm mb-3">
                  <Flame className="w-5 h-5 text-yellow-200 fill-yellow-200 shrink-0" />
                  <span>Săn Sale Giảm Giá Nha Anh Em</span>
                </div>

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
              ) : saleProducts.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-400">
                  Hiện chưa có sản phẩm khuyến mãi nào.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                  {saleProducts.map((product) => (
                    <div
                      key={product.id}
                      onClick={() => openProductModal(product)}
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
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/85 text-white text-[10px] font-extrabold shadow">
                          {getDvrCode(product.id)}
                        </span>
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#DC2626] text-white text-[10px] font-black shadow">
                          {product.product_type === "boost"
                            ? "Cày thuê"
                            : `Còn ${product.stock}`}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-bold line-clamp-1 mb-1 group-hover:text-[#EA580C] transition">
                          {product.name}
                        </p>
                        <span className="text-xs sm:text-sm font-extrabold text-[#DC2626]">
                          Giá Bán: {formatMoney(product.price)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 5. DANH MỤC GAME & DỊCH VỤ (Bấm vào sẽ mở trang danh mục riêng) */}
          <section className="space-y-3 pt-2">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#FF512F] to-[#F97316]" />
              <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-tight">
                Danh Mục Game & Dịch Vụ
              </h2>
            </div>

            {categories.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`category-glow-card group text-left rounded-2xl overflow-hidden border-2 transition-all duration-300 hover:-translate-y-1.5 cursor-pointer ${
                      darkMode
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
                ))}
              </div>
            )}
          </section>
        </main>
      )}

      {/* ===================================================================== */}
      {/* HỆ THỐNG 3 POPUP NẠP TIỀN                                             */}
      {/* ===================================================================== */}

      {/* MODAL 1: CHỌN PHƯƠNG THỨC NẠP TIỀN */}
      {topupModalStep === "method" && (
        <div
          onClick={() => setTopupModalStep("none")}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-slate-100"
                : "bg-white border-slate-100 text-slate-800"
            }`}
          >
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base sm:text-lg font-extrabold">
                Chọn phương thức nạp tiền
              </h3>
              <button
                type="button"
                onClick={() => setTopupModalStep("none")}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 divide-y divide-slate-100 dark:divide-slate-800">
              <button
                type="button"
                onClick={() => setTopupModalStep("card")}
                className="w-full py-3.5 px-2 flex items-center gap-4 text-left hover:bg-orange-50/60 dark:hover:bg-slate-800/70 rounded-xl transition group cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-md shrink-0 group-hover:scale-105 transition-transform">
                  <CreditCard className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <p className="text-sm sm:text-base font-extrabold group-hover:text-[#EA580C] transition">
                    Nạp thẻ cào (Card)
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Viettel, Vinaphone, Mobifone, Garena, Zing.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-[#FF512F] transition" />
              </button>

              <button
                type="button"
                onClick={() => setTopupModalStep("bank")}
                className="w-full py-3.5 px-2 flex items-center gap-4 text-left hover:bg-orange-50/60 dark:hover:bg-slate-800/70 rounded-xl transition group cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <span className="font-black text-blue-600 text-base tracking-tighter">
                    MB
                  </span>
                </div>
                <div className="flex-1">
                  <p className="text-sm sm:text-base font-extrabold group-hover:text-[#EA580C] transition">
                    Ngân Hàng MB Bank
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Chuyển khoản QR Auto 24/7 (Cộng tiền sau 1-3 phút)
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-[#FF512F] transition" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: NẠP THẺ CÀO */}
      {topupModalStep === "card" && (
        <div
          onClick={() => setTopupModalStep("none")}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-slate-100"
                : "bg-white border-slate-100 text-slate-800"
            }`}
          >
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTopupModalStep("method")}
                  title="Quay lại chọn phương thức"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h3 className="text-base sm:text-lg font-extrabold">
                  Nạp thẻ cào
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTopupModalStep("none")}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCardDeposit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-extrabold mb-2">
                  Loại thẻ
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {CARD_TYPES.map((item) => {
                    const active = selectedCardId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedCardId(item.id)}
                        className={`py-2.5 px-1 rounded-xl border text-xs font-extrabold transition flex items-center justify-center ${
                          active
                            ? "border-[#FF512F] bg-orange-50/80 shadow-sm ring-1 ring-[#FF512F]/40"
                            : darkMode
                            ? "border-slate-700 bg-slate-800 hover:border-slate-600"
                            : "border-slate-200 bg-white hover:border-orange-200"
                        } ${item.color}`}
                      >
                        {item.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold mb-1.5">
                  Mệnh giá
                </label>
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
                    <option value="">-- Chọn đúng mệnh giá. Sai mất thẻ --</option>
                    {CARD_AMOUNTS.map((amt) => (
                      <option key={amt} value={amt}>
                        {amt.toLocaleString("vi-VN")}đ (Thực nhận:{" "}
                        {Math.floor(amt * 0.8).toLocaleString("vi-VN")}đ)
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold mb-1.5">
                    Mã thẻ
                  </label>
                  <input
                    type="text"
                    placeholder="Nhập mã thẻ cào"
                    value={cardPin}
                    onChange={(e) => setCardPin(e.target.value)}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#FF512F] ${
                      darkMode
                        ? "bg-slate-800 border-slate-700 text-slate-100"
                        : "bg-white border-slate-200 text-slate-800"
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold mb-1.5">
                    Seri
                  </label>
                  <input
                    type="text"
                    placeholder="Nhập số seri thẻ"
                    value={cardSerial}
                    onChange={(e) => setCardSerial(e.target.value)}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#FF512F] ${
                      darkMode
                        ? "bg-slate-800 border-slate-700 text-slate-100"
                        : "bg-white border-slate-200 text-slate-800"
                    }`}
                  />
                </div>
              </div>

              <div className="pt-1 space-y-3">
                <button
                  type="submit"
                  disabled={submittingCard}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] hover:opacity-95 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-orange-500/20 transition active:scale-95 disabled:opacity-60"
                >
                  {submittingCard ? "Đang gửi thẻ..." : "Nạp Thẻ Ngay"}
                </button>

                <p className="text-xs italic text-slate-500">
                  Xem danh sách nạp thẻ{" "}
                  <Link
                    to="/lich-su-nap"
                    onClick={() => setTopupModalStep("none")}
                    className="text-[#DC2626] font-extrabold underline hover:text-[#EA580C]"
                  >
                    tại đây (click)
                  </Link>
                </p>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: NGÂN HÀNG (BANK ATM) - TỰ ĐỘNG */}
      {topupModalStep === "bank" && (
        <div
          onClick={() => setTopupModalStep("none")}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-slate-100"
                : "bg-white border-slate-100 text-slate-800"
            }`}
          >
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTopupModalStep("method")}
                  title="Quay lại chọn phương thức"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h3 className="text-base sm:text-lg font-extrabold">
                  Ngân hàng (Bank ATM) - Tự động
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTopupModalStep("none")}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div
                className={`rounded-2xl border p-4 flex flex-col sm:flex-row items-center gap-4 ${
                  darkMode
                    ? "bg-slate-800/60 border-slate-700"
                    : "bg-slate-50/70 border-slate-100"
                }`}
              >
                <div className="flex flex-col items-center shrink-0">
                  <div className="w-36 h-36 rounded-xl bg-white p-2 border border-slate-200 shadow-xs flex items-center justify-center">
                    <img
                      src={sepayQrUrl}
                      alt="QR SePay MB Bank"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1.5 text-center">
                    Quét mã bằng app ngân hàng
                  </span>
                </div>

                <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      NGÂN HÀNG
                    </p>
                    <p className="text-xs sm:text-sm font-extrabold">
                      {BANK_INFO.bankFullName}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      CHỦ TÀI KHOẢN
                    </p>
                    <p className="text-xs sm:text-sm font-extrabold">
                      {BANK_INFO.accountHolder}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      SỐ TÀI KHOẢN
                    </p>
                    <div className="inline-flex items-center gap-2 mt-0.5">
                      <span className="text-base sm:text-lg font-black text-[#DC2626] tracking-wide">
                        {BANK_INFO.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(BANK_INFO.accountNumber, "số tài khoản")
                        }
                        className="p-1.5 rounded-lg bg-red-50 text-[#DC2626] hover:bg-red-100 transition"
                        title="Sao chép số tài khoản"
                      >
                        {copiedField === "số tài khoản" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                  <span>Nội dung chuyển khoản</span>
                  <span className="text-[#DC2626]">(bắt buộc)</span>
                </p>

                <div
                  className={`rounded-xl border-2 border-dashed border-red-200 dark:border-red-900/60 px-4 py-3 flex items-center justify-between ${
                    darkMode ? "bg-red-950/20" : "bg-red-50/40"
                  }`}
                >
                  <span className="text-base sm:text-lg font-black text-[#DC2626] tracking-wide">
                    {user ? sepayContent : "Vui lòng đăng nhập"}
                  </span>

                  {user ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(sepayContent, "nội dung chuyển khoản")
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#FF512F] to-[#F97316] hover:opacity-95 text-white text-xs font-extrabold shadow-xs transition active:scale-95"
                    >
                      {copiedField === "nội dung chuyển khoản" ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Đã copy</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <Link
                      to="/dang-nhap"
                      onClick={() => setTopupModalStep("none")}
                      className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-xs font-extrabold"
                    >
                      Đăng nhập
                    </Link>
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-1 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <p>
                    Ghi đúng nội dung{" "}
                    <strong className="text-[#DC2626]">{sepayContent}</strong>{" "}
                    để tiền được cộng tự động.
                  </p>
                </div>

                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p>
                    Chuyển xong đợi{" "}
                    <strong className="text-emerald-600">1 - 3 phút</strong>,
                    tiền sẽ tự cộng vào tài khoản, không cần báo admin.
                  </p>
                </div>

                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-[#DC2626]">
                      Min BANK là 2.000đ.
                    </strong>{" "}
                    Không dùng MoMo hoặc quét nhầm QR khi nạp ZaloPay, chỉ copy
                    đúng thông tin dán vào.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL CHI TIẾT SẢN PHẨM & THANH TOÁN (ACCOUNT & BOOST QUA RPC)        */}
      {/* ===================================================================== */}
      {activeProduct && (
        <div
          onClick={() => setActiveProduct(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden my-auto ${
              darkMode
                ? "bg-slate-900 border-slate-800 text-slate-100"
                : "bg-white border-slate-100 text-slate-800"
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-[#FF512F]/10 to-[#F97316]/10">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-extrabold">
                    {getDvrCode(activeProduct.id)}
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#EA580C]">
                    {activeProduct.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Danh mục: {activeProduct.category}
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

            <div className="p-5 space-y-4">
              {purchaseResult ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-extrabold text-sm sm:text-base">
                        Giao dịch thành công!
                      </h4>
                      <p className="text-xs mt-0.5">
                        Mã đơn hàng:{" "}
                        <strong className="font-black">
                          {purchaseResult.order_code}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {purchaseResult.account_infos &&
                  purchaseResult.account_infos.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-extrabold uppercase text-slate-500">
                        Thông tin tài khoản đã nhận:
                      </p>
                      <div className="p-3.5 rounded-xl bg-slate-900 text-emerald-400 font-mono text-xs space-y-1.5 max-h-48 overflow-y-auto">
                        {purchaseResult.account_infos.map((info, i) => (
                          <div key={i}>{info}</div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            purchaseResult.account_infos!.join("\n"),
                            "thông tin tài khoản"
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-50 text-[#EA580C] text-xs font-bold hover:bg-orange-100 transition"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Sao chép toàn bộ thông tin acc
                      </button>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-orange-50/70 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
                      {purchaseResult.is_boost
                        ? "Đơn cày thuê của bạn đã được ghi nhận. Bạn có thể theo dõi tiến độ tại mục Lịch sử cày thuê."
                        : "Đơn đặt trước của bạn đang chờ Admin duyệt. Vui lòng kiểm tra mục Lịch sử mua nick."}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <Link
                      to={
                        purchaseResult.is_boost
                          ? "/lich-su-cay-thue"
                          : "/lich-su-mua"
                      }
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-xs font-bold"
                    >
                      Xem lịch sử đơn hàng
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCheckout} className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <img
                      src={
                        activeProduct.image_url ||
                        "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=600&auto=format&fit=crop"
                      }
                      alt={activeProduct.name}
                      className="w-full sm:w-52 aspect-[16/10] object-cover rounded-2xl border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="space-y-2 flex-1">
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                        {activeProduct.description ||
                          "Tài khoản / dịch vụ uy tín tại dichvuroblox4.store."}
                      </p>
                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-lg sm:text-xl font-black text-[#DC2626]">
                          {formatMoney(activeProduct.price)}
                        </span>
                        {activeProduct.product_type === "account" && (
                          <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-[#EA580C] text-xs font-bold">
                            Còn {activeProduct.stock} nick
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {activeProduct.product_type === "boost" ? (
                    <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold mb-1">
                            Tài khoản Roblox *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Nhập username Roblox"
                            value={boostUsername}
                            onChange={(e) => setBoostUsername(e.target.value)}
                            className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#FF512F] ${
                              darkMode
                                ? "bg-slate-800 border-slate-700"
                                : "bg-slate-50 border-slate-200"
                            }`}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold mb-1">
                            Mật khẩu Roblox *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Nhập mật khẩu"
                            value={boostPassword}
                            onChange={(e) => setBoostPassword(e.target.value)}
                            className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#FF512F] ${
                              darkMode
                                ? "bg-slate-800 border-slate-700"
                                : "bg-slate-50 border-slate-200"
                            }`}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Ghi chú cho Admin / CTV (nếu có 2FA, backup code...)
                        </label>
                        <input
                          type="text"
                          placeholder="Ví dụ: Đã tắt xác minh 2 bước..."
                          value={boostNote}
                          onChange={(e) => setBoostNote(e.target.value)}
                          className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#FF512F] ${
                            darkMode
                              ? "bg-slate-800 border-slate-700"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Số lượng mua
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, Math.min(100, activeProduct.stock))}
                          value={quantity}
                          onChange={(e) =>
                            setQuantity(
                              Math.max(
                                1,
                                Math.min(
                                  Math.max(1, activeProduct.stock),
                                  Number(e.target.value) || 1
                                )
                              )
                            )
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm font-bold focus:outline-none focus:border-[#FF512F] ${
                            darkMode
                              ? "bg-slate-800 border-slate-700"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Mã giảm giá (nếu có)
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            placeholder="Nhập mã giảm giá..."
                            value={discountCode}
                            onChange={(e) =>
                              setDiscountCode(e.target.value.toUpperCase())
                            }
                            className={`w-full rounded-xl border pl-8 pr-3 py-2 text-xs sm:text-sm uppercase focus:outline-none focus:border-[#FF512F] ${
                              darkMode
                                ? "bg-slate-800 border-slate-700"
                                : "bg-slate-50 border-slate-200"
                            }`}
                          />
                          <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs text-slate-400 block">
                        Tổng thanh toán dự kiến:
                      </span>
                      <span className="text-lg font-black text-[#DC2626]">
                        {formatMoney(
                          activeProduct.price *
                            (activeProduct.product_type === "boost"
                              ? 1
                              : quantity)
                        )}
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={
                        isPurchasing ||
                        (activeProduct.product_type === "account" &&
                          activeProduct.stock <= 0)
                      }
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] hover:opacity-95 text-white text-sm font-extrabold shadow-md transition active:scale-95 disabled:opacity-50"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>
                        {isPurchasing
                          ? "Đang xử lý..."
                          : activeProduct.product_type === "account" &&
                            activeProduct.stock <= 0
                          ? "Đang hết hàng"
                          : "Múc bằng ngay"}
                      </span>
                    </button>
                  </div>
                </form>
              )}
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
