import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  User,
  History,
  CircleDollarSign,
  Lock,
  Moon,
  Sun,
  ChevronDown,
  ChevronRight,
  LogOut,
  ShieldCheck,
  Coins,
  X,
  CreditCard,
  Building2,
  ArrowLeft,
  Copy,
  Check,
  Info,
} from "lucide-react";

interface ProfileData {
  id: string;
  user_id: string;
  display_name: string | null;
  username: string | null;
  email: string | null;
  avatar_url: string | null;
  balance: number;
  transfer_code: string | null;
  recharge_code: string | null;
  created_at: string | null;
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

const getNumericId = (uid: string) => {
  let num = 100000;
  for (let i = 0; i < uid.length; i++) {
    num = (num * 31 + uid.charCodeAt(i)) % 900000;
  }
  return String(100000 + Math.abs(num));
};

const formatJoinDate = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

export default function Profile() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [roleLabel, setRoleLabel] = useState<"Thành Viên" | "Admin" | "CTV">(
    "Thành Viên"
  );
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCtv, setIsCtv] = useState(false);
  const [shopLogoUrl, setShopLogoUrl] = useState("");
  const [loading, setLoading] = useState(true);

  const [darkMode, setDarkMode] = useState(() =>
    document.documentElement.classList.contains("dark")
  );
  const [showUserMenu, setShowUserMenu] = useState(false);

  // Hệ thống 3 Modal Nạp Tiền giống trang chủ
  const [topupModalStep, setTopupModalStep] = useState<
    "none" | "method" | "card" | "bank"
  >("none");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState("viettel");
  const [cardAmount, setCardAmount] = useState("");
  const [cardPin, setCardPin] = useState("");
  const [cardSerial, setCardSerial] = useState("");
  const [submittingCard, setSubmittingCard] = useState(false);

  // Modal thêm / cập nhật email
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  // Form đổi mật khẩu
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPass, setUpdatingPass] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    loadProfileData(user.id);
  }, [user]);

  const loadProfileData = async (authUserId: string) => {
    setLoading(true);
    try {
      const [profRes, sessionRes, settingsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "id, user_id, display_name, username, email, avatar_url, balance, transfer_code, recharge_code, created_at"
          )
          .eq("user_id", authUserId)
          .maybeSingle(),
        supabase.rpc("get_session_data"),
        supabase.from("shop_settings").select("key, value"),
      ]);

      if (profRes.data) {
        const p = profRes.data as ProfileData;
        setProfile(p);
        setNewEmail(p.email || user?.email || "");
      }

      if (sessionRes.data && typeof sessionRes.data === "object") {
        const s = sessionRes.data as Record<string, any>;
        const adminFlag = Boolean(s.is_admin);
        const ctvFlag = Boolean(s.is_ctv);
        setIsAdmin(adminFlag);
        setIsCtv(ctvFlag);
        if (adminFlag) setRoleLabel("Admin");
        else if (ctvFlag) setRoleLabel("CTV");
        else setRoleLabel("Thành Viên");
      }

      if (settingsRes.data) {
        const map: Record<string, string> = {};
        (settingsRes.data as { key: string; value: string }[]).forEach((row) => {
          map[row.key] = row.value;
        });
        setShopLogoUrl(
          (map.shop_logo || map.logo_url || map.site_logo || "").trim()
        );
      }
    } catch (err) {
      console.error("Lỗi tải trang thông tin tài khoản:", err);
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

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newEmail.trim();
    if (!trimmed || !trimmed.includes("@")) {
      toast.error("Vui lòng nhập địa chỉ email hợp lệ!");
      return;
    }

    setSavingEmail(true);
    try {
      const { error: authErr } = await supabase.auth.updateUser({
        email: trimmed,
      });
      if (authErr) throw authErr;

      if (user?.id) {
        await supabase
          .from("profiles")
          .update({ email: trimmed })
          .eq("user_id", user.id);
      }

      toast.success(
        "Đã cập nhật email! Vui lòng kiểm tra hộp thư nếu có yêu cầu xác nhận."
      );
      setEmailModalOpen(false);
      if (user?.id) loadProfileData(user.id);
    } catch (err: any) {
      toast.error(err?.message || "Cập nhật email thất bại!");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("Mật khẩu mới phải có ít nhất 6 ký tự!");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Xác nhận mật khẩu mới không khớp!");
      return;
    }

    setUpdatingPass(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      toast.success("Đổi mật khẩu thành công!");
      setPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast.error(err?.message || "Đổi mật khẩu thất bại!");
    } finally {
      setUpdatingPass(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    setShowUserMenu(false);
    navigate("/dang-nhap");
  };

  if (!user && !loading) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full text-center space-y-4 shadow-xs">
          <h1 className="text-lg font-bold text-slate-800 dark:text-slate-100">
            Bạn chưa đăng nhập
          </h1>
          <p className="text-sm text-slate-500">
            Vui lòng đăng nhập để xem thông tin tài khoản và đổi mật khẩu.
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
  const currentEmail = profile?.email || user?.email || "";
  const balanceValue = Number(profile?.balance ?? 0);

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
              onClick={() => setTopupModalStep("method")}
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
                      to="/lich-su-mua"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2 px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <History className="w-4 h-4 text-slate-400" />
                      <span>Lịch sử giao dịch</span>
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

      {/* Nội dung chính 2 cột */}
      <main className="max-w-6xl mx-auto px-4 pt-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Cột trái: Avatar + Menu */}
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
              <button
                type="button"
                className="w-full flex items-center gap-2.5 px-4 py-3 bg-[#DC2626] text-white text-xs sm:text-sm font-semibold text-left"
              >
                <User className="w-4 h-4 shrink-0" />
                <span>Thông tin tài khoản</span>
              </button>

              <Link
                to="/lich-su-mua"
                className="w-full flex items-center gap-2.5 px-4 py-3 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border-t border-slate-100 dark:border-slate-800 transition-colors"
              >
                <History className="w-4 h-4 shrink-0 text-slate-500" />
                <span>Lịch sử</span>
              </Link>

              <button
                type="button"
                onClick={() => setTopupModalStep("method")}
                className="w-full flex items-center gap-2.5 px-4 py-3 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border-t border-slate-100 dark:border-slate-800 text-left transition-colors cursor-pointer"
              >
                <CircleDollarSign className="w-4 h-4 shrink-0 text-slate-500" />
                <span>Nạp tiền (Tự động)</span>
              </button>
            </nav>
          </aside>

          {/* Cột phải: Tiêu đề + Thẻ 2 cột Thông tin cá nhân / Đổi mật khẩu */}
          <section className="md:col-span-9 space-y-4">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              Thông tin tài khoản
            </h1>

            <div className="bg-white dark:bg-slate-900 rounded-md border border-slate-200/80 dark:border-slate-800 p-5 sm:p-7 shadow-2xs">
              {loading ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  Đang tải thông tin tài khoản...
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-0">
                  {/* Trái: Thông tin cá nhân */}
                  <div className="lg:col-span-6 lg:pr-8 lg:border-r lg:border-slate-100 dark:lg:border-slate-800 space-y-5">
                    <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <User className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                      <span>Thông tin cá nhân</span>
                    </h2>

                    <div className="space-y-4 text-xs sm:text-sm">
                      <div className="grid grid-cols-12 items-center gap-2">
                        <span className="col-span-5 text-slate-700 dark:text-slate-300 font-medium">
                          ID
                        </span>
                        <span className="col-span-7 font-bold text-slate-900 dark:text-slate-100">
                          {accountId}
                        </span>
                      </div>

                      <div className="grid grid-cols-12 items-center gap-2">
                        <span className="col-span-5 text-slate-700 dark:text-slate-300 font-medium">
                          Tên tài khoản
                        </span>
                        <span className="col-span-7 font-semibold text-[#DC2626] break-all">
                          {displayAccountName}
                        </span>
                      </div>

                      <div className="grid grid-cols-12 items-center gap-2">
                        <span className="col-span-5 text-slate-700 dark:text-slate-300 font-medium">
                          Email
                        </span>
                        <div className="col-span-7 flex flex-wrap items-center gap-2">
                          {currentEmail ? (
                            <>
                              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 break-all">
                                {currentEmail}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setNewEmail(currentEmail);
                                  setEmailModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold uppercase cursor-pointer"
                              >
                                ĐỔI EMAIL
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setNewEmail("");
                                setEmailModalOpen(true);
                              }}
                              className="px-3 py-1 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase cursor-pointer"
                            >
                              THÊM EMAIL
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-12 items-center gap-2">
                        <span className="col-span-5 text-slate-700 dark:text-slate-300 font-medium">
                          Nhóm tài khoản
                        </span>
                        <div className="col-span-7">
                          <span className="inline-block px-2.5 py-0.5 rounded bg-[#0EA5E9] text-white text-xs font-semibold">
                            {roleLabel}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-12 items-center gap-2">
                        <span className="col-span-5 text-slate-700 dark:text-slate-300 font-medium">
                          Ví chính
                        </span>
                        <span className="col-span-7 font-bold text-[#DC2626]">
                          {balanceValue.toLocaleString("vi-VN")}đ
                        </span>
                      </div>

                      <div className="grid grid-cols-12 items-center gap-2">
                        <span className="col-span-5 text-slate-700 dark:text-slate-300 font-medium">
                          Ngày tham gia
                        </span>
                        <span className="col-span-7 font-bold text-slate-900 dark:text-slate-100">
                          {formatJoinDate(profile?.created_at ?? null)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Phải: Đổi mật khẩu */}
                  <div className="lg:col-span-6 lg:pl-8 space-y-5">
                    <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <Lock className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                      <span>Đổi mật khẩu</span>
                    </h2>

                    <form onSubmit={handleChangePassword} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                          Mật khẩu mới
                        </label>
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Nhập mật khẩu mới..."
                          className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                          Xác nhận mật khẩu mới
                        </label>
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Nhập lại mật khẩu mới..."
                          className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={updatingPass}
                        className="w-full py-2.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {updatingPass ? "Đang cập nhật..." : "Cập nhật"}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* =========================================================
          HỆ THỐNG 3 MODAL NẠP TIỀN GIỐNG TRANG CHỦ
         ========================================================= */}
      {topupModalStep !== "none" && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTopupModalStep("none")}
        >
          {topupModalStep === "method" && (
            <div
              className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black uppercase">
                  Chọn phương thức nạp tiền
                </h3>
                <button
                  type="button"
                  onClick={() => setTopupModalStep("none")}
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setTopupModalStep("card")}
                  className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-orange-400 hover:bg-orange-50/40 dark:hover:border-orange-500 flex items-center justify-between text-left transition-all cursor-pointer"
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
                  className="w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-blue-400 hover:bg-blue-50/40 dark:hover:border-blue-500 flex items-center justify-between text-left transition-all cursor-pointer"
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

          {topupModalStep === "card" && (
            <div
              className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTopupModalStep("method")}
                    className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-bold outline-none focus:border-orange-500"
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
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1">Số Seri</label>
                  <input
                    type="text"
                    placeholder="Nhập số seri in trên thẻ..."
                    value={cardSerial}
                    onChange={(e) => setCardSerial(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs outline-none focus:border-orange-500"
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

          {topupModalStep === "bank" && (
            <div
              className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTopupModalStep("method")}
                    className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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

      {/* Modal thêm / đổi email */}
      {emailModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setEmailModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase">
                {currentEmail ? "Đổi địa chỉ email" : "Thêm địa chỉ email"}
              </h3>
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEmail} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Địa chỉ Email
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="example@gmail.com"
                  className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEmailModalOpen(false)}
                  className="px-4 py-2 rounded border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingEmail}
                  className="px-4 py-2 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                >
                  {savingEmail ? "Đang lưu..." : "Lưu email"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
```[cite: 1, 5, 10]

Bạn dán đè toàn bộ code trên vào `src/pages/Profile.tsx` và push lên GitHub nhé — khi bấm **Nạp tiền (Tự động)** ở sidebar hoặc nút **Nạp tiền** trên header đều mở đúng modal giống trang chủ.
