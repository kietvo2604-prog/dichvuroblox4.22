import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  User,
  History as HistoryIcon,
  CircleDollarSign,
  ShoppingCart,
  Rocket,
  Coins,
  CreditCard,
  FileText,
  Moon,
  Sun,
  ChevronDown,
  LogOut,
  ShieldCheck,
  Copy,
  Check,
  QrCode,
  X,
} from "lucide-react";

type HistoryTab = "account" | "boost" | "deposit" | "topup";
type TopupModalMode = "select" | "bank" | "card" | null;

interface ProfileData {
  id: string;
  user_id: string;
  display_name: string | null;
  username: string | null;
  email: string | null;
  avatar_url: string | null;
  balance: number;
  transfer_code?: string | null;
}

interface OrderRow {
  id: string;
  order_code: string | null;
  product_name: string | null;
  product_category: string | null;
  price: number | null;
  account_info: string | null;
  status: string | null;
  created_at: string;
}

interface BoostOrderRow {
  id: string;
  order_code: string | null;
  product_name: string | null;
  price: number | null;
  account_username: string | null;
  status: string | null;
  admin_note: string | null;
  created_at: string;
}

interface TopupRow {
  id: string;
  amount: number | null;
  method: string | null;
  status: string | null;
  note: string | null;
  created_at: string;
}

const CARD_TYPES = [
  { id: "viettel", name: "Viettel" },
  { id: "vinaphone", name: "Vinaphone" },
  { id: "mobifone", name: "Mobifone" },
  { id: "garena", name: "Garena" },
  { id: "zing", name: "Zing" },
];

const DENOMINATIONS = [10000, 20000, 50000, 100000, 200000, 500000, 1000000];

const getNumericId = (uid: string) => {
  let num = 100000;
  for (let i = 0; i < uid.length; i++) {
    num = (num * 31 + uid.charCodeAt(i)) % 900000;
  }
  return String(100000 + Math.abs(num));
};

const formatDateTime = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN");
};

const formatMoney = (val: number | null | undefined) =>
  `${(Number(val) || 0).toLocaleString("vi-VN")}đ`;

export default function History() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [activeTab, setActiveTab] = useState<HistoryTab>("account");
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCtv, setIsCtv] = useState(false);
  const [shopLogoUrl, setShopLogoUrl] = useState("");
  const [loading, setLoading] = useState(true);

  const [accountOrders, setAccountOrders] = useState<OrderRow[]>([]);
  const [depositOrders, setDepositOrders] = useState<OrderRow[]>([]);
  const [boostOrders, setBoostOrders] = useState<BoostOrderRow[]>([]);
  const [topupRequests, setTopupRequests] = useState<TopupRow[]>([]);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(() =>
    document.documentElement.classList.contains("dark")
  );
  const [showUserMenu, setShowUserMenu] = useState(false);

  // State modal nạp tiền ngay tại trang Lịch sử
  const [topupModal, setTopupModal] = useState<TopupModalMode>(null);
  const [selectedCard, setSelectedCard] = useState("viettel");
  const [selectedDenom, setSelectedDenom] = useState(100000);
  const [serial, setSerial] = useState("");
  const [pin, setPin] = useState("");
  const [submittingCard, setSubmittingCard] = useState(false);

  const sepayContent = profile?.transfer_code || "VAK000";
  const sepayQr = useMemo(
    () =>
      `https://qr.sepay.vn/img?acc=0987672604&bank=MB&amount=&des=${encodeURIComponent(
        sepayContent
      )}`,
    [sepayContent]
  );

  useEffect(() => {
    loadShopLogo();
    if (!user) {
      setLoading(false);
      return;
    }
    loadAllHistory(user.id);
  }, [user]);

  const loadShopLogo = async () => {
    try {
      const { data } = await supabase.from("shop_settings").select("key, value");
      if (data) {
        const map: Record<string, string> = {};
        (data as { key: string; value: string }[]).forEach((row) => {
          map[row.key] = row.value;
        });
        setShopLogoUrl(
          (map.shop_logo || map.logo_url || map.site_logo || "").trim()
        );
      }
    } catch (err) {
      console.error("Lỗi tải logo:", err);
    }
  };

  const loadAllHistory = async (authUserId: string) => {
    setLoading(true);
    try {
      const [profRes, sessionRes, ordRes, boostRes, topupRes] =
        await Promise.all([
          supabase
            .from("profiles")
            .select(
              "id, user_id, display_name, username, email, avatar_url, balance, transfer_code"
            )
            .eq("user_id", authUserId)
            .maybeSingle(),
          supabase.rpc("get_session_data"),
          supabase
            .from("orders")
            .select(
              "id, order_code, product_name, product_category, price, account_info, status, created_at"
            )
            .eq("user_id", authUserId)
            .order("created_at", { ascending: false }),
          supabase
            .from("boost_orders")
            .select(
              "id, order_code, product_name, price, account_username, status, admin_note, created_at"
            )
            .eq("user_id", authUserId)
            .order("created_at", { ascending: false }),
          supabase
            .from("topup_requests")
            .select("id, amount, method, status, note, created_at")
            .eq("user_id", authUserId)
            .order("created_at", { ascending: false }),
        ]);

      if (profRes.data) {
        setProfile(profRes.data as ProfileData);
      }

      if (sessionRes.data && typeof sessionRes.data === "object") {
        const s = sessionRes.data as Record<string, any>;
        setIsAdmin(Boolean(s.is_admin));
        setIsCtv(Boolean(s.is_ctv));
      }

      const allOrders = (ordRes.data as OrderRow[] | null) || [];
      setAccountOrders(
        allOrders.filter((o) => {
          const st = (o.status || "").toLowerCase();
          const cat = (o.product_category || "").toLowerCase();
          return (
            !st.includes("deposit") &&
            !st.includes("pre_order") &&
            !cat.includes("cọc")
          );
        })
      );
      setDepositOrders(
        allOrders.filter((o) => {
          const st = (o.status || "").toLowerCase();
          const cat = (o.product_category || "").toLowerCase();
          return (
            st.includes("deposit") ||
            st.includes("pre_order") ||
            cat.includes("cọc")
          );
        })
      );

      setBoostOrders((boostRes.data as BoostOrderRow[] | null) || []);
      setTopupRequests((topupRes.data as TopupRow[] | null) || []);
    } catch (err) {
      console.error("Lỗi tải lịch sử:", err);
    } finally {
      setLoading(false);
    }
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    document.documentElement.classList.toggle("light", !next);
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    toast.success("Đã sao chép!");
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleLogout = async () => {
    await signOut();
    setShowUserMenu(false);
    navigate("/dang-nhap");
  };

  const openTopupModal = () => {
    if (!user) {
      toast.error("Vui lòng đăng nhập để nạp tiền");
      navigate("/dang-nhap");
      return;
    }
    setTopupModal("select");
  };

  const handleSubmitCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanSerial = serial.replace(/\D/g, "");
    const cleanPin = pin.replace(/\D/g, "");
    if (!cleanSerial || !cleanPin) {
      toast.error("Vui lòng nhập đầy đủ số Seri và Mã thẻ");
      return;
    }

    setSubmittingCard(true);
    try {
      const receivedAmount = Math.round(selectedDenom * 0.8);
      const { data: inserted, error: insertErr } = await supabase
        .from("topup_requests")
        .insert({
          user_id: user.id,
          amount: receivedAmount,
          method: `Thẻ cào ${selectedCard.toUpperCase()} (${selectedDenom.toLocaleString(
            "vi-VN"
          )}đ)`,
          status: "pending",
          note: `Seri: ${cleanSerial} | PIN: ${cleanPin}`,
        })
        .select("id")
        .single();

      if (insertErr) throw insertErr;

      await supabase.functions.invoke("charge-card", {
        body: {
          topup_id: inserted?.id,
          telco: selectedCard.toUpperCase(),
          amount: selectedDenom,
          serial: cleanSerial,
          code: cleanPin,
        },
      });

      toast.success("Đã gửi thẻ cào lên hệ thống xử lý!");
      setSerial("");
      setPin("");
      setTopupModal(null);
      setActiveTab("topup");
      loadAllHistory(user.id);
    } catch (err: any) {
      toast.error("Gửi thẻ thất bại", { description: err?.message });
    } finally {
      setSubmittingCard(false);
    }
  };

  if (!user && !loading) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full text-center space-y-4 shadow-xs">
          <h1 className="text-lg font-bold text-slate-800 dark:text-slate-100">
            Bạn chưa đăng nhập
          </h1>
          <p className="text-sm text-slate-500">
            Vui lòng đăng nhập để xem lịch sử múc nick, dịch vụ, cọc nick và nạp tiền.
          </p>
          <Link
            to="/dang-nhap"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold transition-colors"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  const displayAccountName =
    profile?.display_name ||
    profile?.username ||
    profile?.email ||
    user?.email ||
    "Tài khoản";
  const accountId = profile?.id
    ? getNumericId(profile.id)
    : user
    ? getNumericId(user.id)
    : "—";
  const balanceValue = Number(profile?.balance ?? 0);

  const emptyMessageMap: Record<HistoryTab, string> = {
    account: "Bạn chưa có giao dịch múc băng nick nào",
    boost: "Bạn chưa có giao dịch dịch vụ nào",
    deposit: "Bạn chưa có giao dịch cọc nick nào",
    topup: "Bạn chưa có giao dịch nạp tiền nào",
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] dark:bg-slate-950 text-slate-800 dark:text-slate-100 pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 shadow-2xs">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            {shopLogoUrl ? (
              <img
                src={shopLogoUrl}
                alt="DICHVUROBLOX4.STORE"
                className="h-10 w-auto object-contain"
              />
            ) : (
              <span className="font-black text-base sm:text-lg tracking-tight text-[#DC2626]">
                DICHVUROBLOX4.STORE
              </span>
            )}
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={openTopupModal}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#F43F5E] hover:opacity-95 text-white text-xs sm:text-sm font-bold shadow-xs transition-opacity cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span>Nạp tiền</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Đổi giao diện"
              className="w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-amber-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xs font-bold">
                    {profile?.avatar_url &&
                    !profile.avatar_url.includes("default-avatar.png") ? (
                      <img
                        src={profile.avatar_url}
                        alt={displayAccountName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      displayAccountName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="hidden sm:flex flex-col items-start leading-tight text-left">
                    <span className="text-xs font-semibold max-w-[110px] truncate">
                      {displayAccountName}
                    </span>
                    <span className="text-[11px] font-bold text-[#DC2626]">
                      {balanceValue.toLocaleString("vi-VN")} đ
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg py-1.5 z-40 text-xs">
                    <Link
                      to="/"
                      onClick={() => setShowUserMenu(false)}
                      className="block px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                    >
                      Trang chủ cửa hàng
                    </Link>
                    {(isAdmin || isCtv) && (
                      <Link
                        to="/admin"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2 px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-amber-600"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{isAdmin ? "Quản trị Admin" : "Trang CTV"}</span>
                      </Link>
                    )}
                    <Link
                      to="/tai-khoan"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2 px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      <span>Thông tin tài khoản</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-4 py-2 text-left text-[#DC2626] hover:bg-red-50 dark:hover:bg-slate-800 font-semibold border-t border-slate-100 dark:border-slate-800 mt-1 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Nội dung chính 2 cột theo ảnh mẫu */}
      <main className="max-w-6xl mx-auto px-4 pt-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Sidebar trái */}
          <aside className="md:col-span-3 space-y-4">
            <div className="flex items-center gap-3 px-1">
              <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sm font-bold">
                {profile?.avatar_url &&
                !profile.avatar_url.includes("default-avatar.png") ? (
                  <img
                    src={profile.avatar_url}
                    alt={displayAccountName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  displayAccountName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {displayAccountName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ID: {accountId}
                </p>
              </div>
            </div>

            <nav className="bg-white dark:bg-slate-900 rounded-md border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xs">
              <Link
                to="/tai-khoan"
                className="w-full flex items-center gap-2.5 px-4 py-3 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <User className="w-4 h-4 shrink-0 text-slate-500" />
                <span>Thông tin tài khoản</span>
              </Link>

              <button
                type="button"
                className="w-full flex items-center gap-2.5 px-4 py-3 bg-[#DC2626] text-white text-xs sm:text-sm font-semibold text-left border-t border-slate-100 dark:border-slate-800"
              >
                <HistoryIcon className="w-4 h-4 shrink-0" />
                <span>Lịch sử</span>
              </button>

              <button
                type="button"
                onClick={openTopupModal}
                className="w-full flex items-center gap-2.5 px-4 py-3 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border-t border-slate-100 dark:border-slate-800 transition-colors text-left cursor-pointer"
              >
                <CircleDollarSign className="w-4 h-4 shrink-0 text-slate-500" />
                <span>Nạp tiền (Tự động)</span>
              </button>
            </nav>
          </aside>

          {/* Cột phải: Khung Lịch sử + 4 tab */}
          <section className="md:col-span-9">
            <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-2xs space-y-5">
              {/* Tiêu đề Lịch sử */}
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#DC2626]" />
                <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  Lịch sử
                </h1>
              </div>

              {/* 4 Tab ngang giống ảnh mẫu */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("account")}
                  className={`flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    activeTab === "account"
                      ? "bg-[#111827] text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      activeTab === "account"
                        ? "bg-white/15 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                  </span>
                  <span>Múc nick</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("boost")}
                  className={`flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    activeTab === "boost"
                      ? "bg-[#111827] text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Rocket className="w-3.5 h-3.5" />
                  </span>
                  <span>Dịch vụ</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("deposit")}
                  className={`flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    activeTab === "deposit"
                      ? "bg-[#111827] text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center">
                    <Coins className="w-3.5 h-3.5" />
                  </span>
                  <span>Cọc nick</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("topup")}
                  className={`flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    activeTab === "topup"
                      ? "bg-[#111827] text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <CreditCard className="w-3.5 h-3.5" />
                  </span>
                  <span>Nạp tiền</span>
                </button>
              </div>

              {/* Nội dung từng tab */}
              {loading ? (
                <div className="py-16 text-center text-sm text-slate-400">
                  Đang tải dữ liệu lịch sử...
                </div>
              ) : activeTab === "account" ? (
                accountOrders.length === 0 ? (
                  <EmptyHistoryBox message={emptyMessageMap.account} />
                ) : (
                  <div className="space-y-3">
                    {accountOrders.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-[#DC2626]">
                              {item.order_code || item.id.slice(0, 8)}
                            </span>
                            <span className="text-xs text-slate-400">
                              - {formatDateTime(item.created_at)}
                            </span>
                          </div>
                          <p className="text-sm font-bold">
                            {item.product_name || "Tài khoản game"}
                          </p>
                          {item.account_info && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <code className="text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded font-mono break-all">
                                {item.account_info}
                              </code>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(item.account_info || "", item.id)
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#EA580C] text-white text-[11px] font-bold cursor-pointer"
                              >
                                {copiedId === item.id ? (
                                  <Check className="w-3 h-3" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>Copy</span>
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-sm font-black text-[#DC2626]">
                            {formatMoney(item.price)}
                          </p>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[11px] font-semibold">
                            {item.status || "Hoàn thành"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : activeTab === "boost" ? (
                boostOrders.length === 0 ? (
                  <EmptyHistoryBox message={emptyMessageMap.boost} />
                ) : (
                  <div className="space-y-3">
                    {boostOrders.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-[#DC2626]">
                              {item.order_code || item.id.slice(0, 8)}
                            </span>
                            <span className="text-xs text-slate-400">
                              - {formatDateTime(item.created_at)}
                            </span>
                          </div>
                          <p className="text-sm font-bold">
                            {item.product_name || "Dịch vụ cày thuê"}
                          </p>
                          {item.account_username && (
                            <p className="text-xs text-slate-500">
                              Tài khoản: <b>{item.account_username}</b>
                            </p>
                          )}
                          {item.admin_note && (
                            <p className="text-xs text-amber-600">
                              Ghi chú: {item.admin_note}
                            </p>
                          )}
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-sm font-black text-[#DC2626]">
                            {formatMoney(item.price)}
                          </p>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-[11px] font-semibold">
                            {item.status || "Đang xử lý"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : activeTab === "deposit" ? (
                depositOrders.length === 0 ? (
                  <EmptyHistoryBox message={emptyMessageMap.deposit} />
                ) : (
                  <div className="space-y-3">
                    {depositOrders.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <span className="text-xs font-extrabold text-[#DC2626]">
                            {item.order_code || item.id.slice(0, 8)}
                          </span>
                          <p className="text-sm font-bold">
                            {item.product_name || "Đơn cọc nick"}
                          </p>
                          <p className="text-xs text-slate-400">
                            {formatDateTime(item.created_at)}
                          </p>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-sm font-black text-[#DC2626]">
                            {formatMoney(item.price)}
                          </p>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded bg-amber-100 text-amber-700 text-[11px] font-semibold">
                            {item.status || "Đã cọc"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : topupRequests.length === 0 ? (
                <EmptyHistoryBox message={emptyMessageMap.topup} />
              ) : (
                <div className="space-y-3">
                  {topupRequests.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-bold">
                          {item.method || "Nạp tiền"}
                        </p>
                        {item.note && (
                          <p className="text-xs text-slate-500">{item.note}</p>
                        )}
                        <p className="text-xs text-slate-400">
                          {formatDateTime(item.created_at)}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-sm font-black text-emerald-600">
                          +{formatMoney(item.amount)}
                        </p>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                          {item.status || "Đang xử lý"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Modal Nạp tiền ngay tại trang Lịch sử */}
      {topupModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                {topupModal !== "select" && (
                  <button
                    type="button"
                    onClick={() => setTopupModal("select")}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    ← Quay lại
                  </button>
                )}
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  {topupModal === "select"
                    ? "Chọn phương thức nạp tiền"
                    : topupModal === "bank"
                    ? "Chuyển khoản MB Bank (QR Auto)"
                    : "Nạp thẻ cào tự động"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTopupModal(null)}
                aria-label="Đóng"
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {topupModal === "select" && (
              <div className="grid grid-cols-1 gap-3">
                <button
                  type="button"
                  onClick={() => setTopupModal("bank")}
                  className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#DC2626] hover:bg-red-50/40 dark:hover:bg-slate-800/70 transition-all text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                      <QrCode className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold">Ngân hàng MB Bank (QR Auto)</p>
                      <p className="text-xs text-slate-500">Cộng tiền tự động 24/7</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#DC2626]">Chọn →</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTopupModal("card")}
                  className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#DC2626] hover:bg-red-50/40 dark:hover:bg-slate-800/70 transition-all text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold">Nạp thẻ cào tự động</p>
                      <p className="text-xs text-slate-500">Viettel, Vina, Mobi, Garena, Zing</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#DC2626]">Chọn →</span>
                </button>
              </div>
            )}

            {topupModal === "bank" && (
              <div className="space-y-3 text-xs sm:text-sm">
                <div className="flex justify-center">
                  <img
                    src={sepayQr}
                    alt="QR chuyển khoản MB Bank"
                    className="w-44 h-44 rounded-xl border border-slate-200 object-contain bg-white p-1"
                  />
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 p-3 space-y-1.5 border border-slate-200/70 dark:border-slate-700">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Ngân hàng:</span>
                    <b>MB Bank</b>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Số tài khoản:</span>
                    <button
                      type="button"
                      onClick={() => handleCopy("0987672604", "stk")}
                      className="inline-flex items-center gap-1 font-bold text-[#DC2626] cursor-pointer"
                    >
                      <span>0987672604</span>
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Chủ tài khoản:</span>
                    <b>VO ANH KIET</b>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Nội dung CK:</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(sepayContent, "nd")}
                      className="inline-flex items-center gap-1 font-mono font-bold text-[#DC2626] cursor-pointer"
                    >
                      <span>{sepayContent}</span>
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {topupModal === "card" && (
              <form onSubmit={handleSubmitCard} className="space-y-3 text-xs sm:text-sm">
                <div>
                  <label className="block font-medium mb-1">Loại thẻ</label>
                  <select
                    value={selectedCard}
                    onChange={(e) => setSelectedCard(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  >
                    {CARD_TYPES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium mb-1">Mệnh giá</label>
                  <select
                    value={selectedDenom}
                    onChange={(e) => setSelectedDenom(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  >
                    {DENOMINATIONS.map((d) => (
                      <option key={d} value={d}>
                        {d.toLocaleString("vi-VN")}đ (Nhận{" "}
                        {Math.round(d * 0.8).toLocaleString("vi-VN")}đ)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium mb-1">Số Seri</label>
                  <input
                    value={serial}
                    onChange={(e) => setSerial(e.target.value)}
                    placeholder="Nhập số Seri..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-medium mb-1">Mã thẻ (PIN)</label>
                  <input
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Nhập mã thẻ..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingCard}
                  className="w-full py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submittingCard ? "Đang gửi thẻ..." : "Nạp thẻ ngay"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyHistoryBox({ message }: { message: string }) {
  return (
    <div className="py-16 px-4 flex flex-col items-center justify-center text-center space-y-3">
      <div className="w-12 h-12 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
        <FileText className="w-6 h-6" />
      </div>
      <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">
        {message}
      </p>
    </div>
  );
}
