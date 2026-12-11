import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Coins, Search, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import {
  DEFAULT_ROBUX_RATE,
  createRobuxOrderWithBalance,
  getRobuxRate,
  robuxOrders,
  type RobuxOrder,
} from "@/lib/robux-orders";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const MAX_ROBUX = 1_000_000_000;
const DISCORD_URL = "https://discord.gg/DichVuRoblox4";
const formatRobux = (amount: number) => `${new Intl.NumberFormat("en-US").format(amount)} R$`;

const RobuxAuto = () => {
  const { user } = useAuth();
  const { formatPrice, t } = useStorePrefs();
  const [robuxRate, setRobuxRate] = useState<number>(DEFAULT_ROBUX_RATE);
  const [username, setUsername] = useState("");
  const [robuxInput, setRobuxInput] = useState("");
  const [notice, setNotice] = useState("");
  const [orderMessage, setOrderMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [recentOrders, setRecentOrders] = useState<RobuxOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const loadRate = useCallback(async () => {
    const rate = await getRobuxRate();
    setRobuxRate(rate);
  }, []);

  const loadMyOrders = useCallback(async () => {
    if (!user) {
      setRecentOrders([]);
      return;
    }
    setLoadingOrders(true);
    const { data } = await robuxOrders()
      .select("id, roblox_username, robux_amount, rate_per_robux, total_price, buyer_user_id, status, created_at, reviewed_at, reviewed_by")
      .eq("buyer_user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10);
    setRecentOrders(data ?? []);
    setLoadingOrders(false);
  }, [user]);

  useEffect(() => {
    void loadRate();
  }, [loadRate]);

  useEffect(() => {
    void loadMyOrders();
  }, [loadMyOrders]);

  const robux = robuxInput.trim() === "" ? 0 : Number(robuxInput);
  const isValidRobux =
    Number.isSafeInteger(robux) &&
    robux > 0 &&
    robux <= MAX_ROBUX &&
    Number.isSafeInteger(robux * robuxRate);
  const total = isValidRobux ? robux * robuxRate : 0;
  const robloxFee = isValidRobux ? Math.ceil(robux * 0.3) : 0;
  const isValidUsername = /^[A-Za-z0-9_]{3,20}$/.test(username.trim());

  const searchRobloxUser = () => {
    if (!isValidUsername) return;
    const searchUrl = `https://www.roblox.com/search/users?keyword=${encodeURIComponent(username.trim())}`;
    window.open(searchUrl, "_blank", "noopener,noreferrer");
  };

  const sendOrderRequest = async () => {
    if (!isValidUsername || !isValidRobux || submitting) return;

    if (!user) {
      setNotice(t("Vui lòng đăng nhập tài khoản để thanh toán bằng số dư và theo dõi đơn Robux.", "Please sign in to pay with balance and track Robux orders."));
      return;
    }

    const orderText = [
      "Yêu cầu mua Robux - DichVuRoblox4",
      `Tài khoản Roblox: ${username.trim()}`,
      `Số Robux muốn nhận: ${formatRobux(robux)}`,
      `Đơn giá: ${formatPrice(robuxRate)} / R$`,
      `Tổng thanh toán: ${formatPrice(total)}`,
    ].join("\n");

    setSubmitting(true);
    setNotice("");
    try {
      const result = await createRobuxOrderWithBalance(username.trim(), robux);
      if (!result.success) {
        setNotice(result.error || t("Chưa thể tạo đơn Robux. Vui lòng thử lại sau.", "Could not create Robux order. Please try again."));
        return;
      }

      setOrderMessage(orderText);
      await loadMyOrders();
      try {
        await navigator.clipboard.writeText(orderText);
        setNotice(t("Đã trừ số dư và lưu đơn Robux. Nội dung đơn cũng đã được sao chép.", "Balance deducted and Robux order saved. Order text copied."));
      } catch {
        setNotice(t("Đã trừ số dư và lưu đơn Robux. Bạn có thể sao chép nội dung bên dưới nếu cần.", "Balance deducted and Robux order saved. You can copy details below."));
      }
    } catch {
      setNotice(t("Chưa thể tạo đơn do lỗi kết nối. Vui lòng thử lại sau.", "Network error while creating order. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (status: RobuxOrder["status"]) => {
    if (status === "approved") {
      return <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">{t("Đã duyệt", "Approved")}</span>;
    }
    if (status === "rejected") {
      return <span className="rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-semibold text-destructive">{t("Từ chối (đã hoàn tiền)", "Rejected (refunded)")}</span>;
    }
    return <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">{t("Chờ duyệt", "Pending")}</span>;
  };

  return (
    <div className="robux-theme min-h-screen bg-background text-foreground">
      <TopBar />
      <Header />
      <main className="mx-auto w-full max-w-7xl px-4 pr-32 pb-28 pt-8 sm:px-6 sm:pr-40 lg:px-8 lg:pr-8 lg:pt-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-border pb-7 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card px-3 py-1.5 font-mono text-xs font-semibold tracking-[0.16em] text-primary">
              <Coins aria-hidden="true" className="h-4 w-4" />
              DichVuRoblox4 / ROBUX AUTO
            </div>
            <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
              {t("Mua Robux, rõ giá từng đơn", "Buy Robux with clear pricing")}
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("Nhập tài khoản Roblox và số Robux muốn nhận để thanh toán trực tiếp bằng số dư tài khoản.", "Enter your Roblox username and desired Robux to pay directly with your balance.")}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            {t("Tỷ giá hiện tại:", "Current rate:")} <strong className="font-mono text-foreground">{formatPrice(robuxRate)} / R$</strong>
          </div>
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)]">
          <Card className="overflow-hidden rounded-2xl border-border bg-card text-card-foreground shadow-none">
            <CardHeader className="border-b border-border px-5 py-5 sm:px-7">
              <p className="font-mono text-xs font-semibold tracking-[0.16em] text-primary">{t("TẠO YÊU CẦU", "CREATE ORDER")}</p>
              <CardTitle className="text-xl sm:text-2xl">{t("Thông tin nhận Robux", "Robux delivery info")}</CardTitle>
              <CardDescription className="leading-relaxed text-muted-foreground">
                {t("Chỉ cần username Roblox. Shop không bao giờ yêu cầu mật khẩu của bạn.", "Only Roblox username is required. We never ask for your password.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 px-5 py-6 sm:px-7">
              <Alert className="border-primary/40 bg-background text-foreground [&>svg]:text-primary">
                <ShieldCheck aria-hidden="true" />
                <AlertTitle className="font-semibold">{t("Lưu ý trước khi tạo Game Pass", "Before creating a Game Pass")}</AlertTitle>
                <AlertDescription className="leading-relaxed text-muted-foreground">
                  {t("Tắt Regional Pricing (Định giá khu vực) cho Game Pass để shop có thể mua đúng giá.", "Disable Regional Pricing on your Game Pass so we can purchase at the exact price.")}
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <label htmlFor="roblox-username" className="font-mono text-xs font-semibold tracking-[0.12em] text-foreground">
                  {t("TÊN TÀI KHOẢN ROBLOX", "ROBLOX USERNAME")}
                </label>
                <div className="flex gap-2">
                  <Input
                    id="roblox-username"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder={t("Nhập username Roblox", "Enter Roblox username")}
                    aria-describedby="username-help"
                    className="h-12 min-w-0 border-border bg-background text-foreground placeholder:text-muted-foreground"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={searchRobloxUser}
                    disabled={!isValidUsername}
                    aria-label={t("Tìm username trên Roblox", "Search username on Roblox")}
                    title={t("Tìm username trên Roblox", "Search username on Roblox")}
                    className="h-12 w-12 shrink-0 border-border bg-background text-foreground hover:bg-muted"
                  >
                    <Search aria-hidden="true" />
                  </Button>
                </div>
                <p id="username-help" className="text-sm leading-relaxed text-muted-foreground">
                  {t("Nhập username, không phải tên hiển thị. Không nhập email hoặc mật khẩu.", "Enter your username, not display name. Never enter email or password.")}
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="robux-amount" className="font-mono text-xs font-semibold tracking-[0.12em] text-foreground">
                  {t("SỐ ROBUX MUỐN NHẬN", "DESIRED ROBUX")}
                </label>
                <div className="relative">
                  <Input
                    id="robux-amount"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={MAX_ROBUX}
                    step="1"
                    value={robuxInput}
                    onChange={(event) => setRobuxInput(event.target.value)}
                    placeholder={t("Ví dụ: 1000", "Example: 1000")}
                    aria-describedby="robux-help"
                    className="h-14 border-border bg-background pr-16 text-lg font-semibold text-foreground placeholder:text-muted-foreground"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center font-mono text-sm text-muted-foreground">R$</span>
                </div>
                <p id="robux-help" className="text-sm leading-relaxed text-muted-foreground">
                  {t("Nhập số nguyên dương. Ví dụ 1.000 R$ theo tỉ giá", "Enter a positive integer. For example 1,000 R$ at")} {formatPrice(robuxRate)}/R$ {t("có giá", "costs")} {formatPrice(1000 * robuxRate)}.
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background p-4">
                <div>
                  <p className="font-semibold text-foreground">{t("Tỷ giá DichVuRoblox4", "DichVuRoblox4 Rate")}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("Đã tính theo số Robux bạn muốn nhận", "Calculated based on Robux you want to receive")}</p>
                </div>
                <span className="shrink-0 font-mono text-lg font-bold text-primary">{formatPrice(robuxRate)}/R$</span>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card className="overflow-hidden rounded-2xl border-border bg-card text-card-foreground shadow-none">
              <CardHeader className="border-b border-border px-5 py-5 sm:px-6">
                <p className="font-mono text-xs font-semibold tracking-[0.16em] text-primary">{t("TÓM TẮT", "SUMMARY")}</p>
                <CardTitle className="text-xl">{t("Chi tiết đơn hàng", "Order summary")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 px-5 py-5 sm:px-6">
                <div className="flex items-center justify-between gap-4 text-sm">
                  <span className="text-muted-foreground">{t("Robux muốn nhận", "Robux to receive")}</span>
                  <span className="font-mono font-semibold text-foreground">
                    {isValidRobux ? formatRobux(robux) : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    {t("Thuế Roblox (30%)", "Roblox Tax (30%)")}
                    <span className="group relative inline-flex" tabIndex={0} aria-label={t("Thuế tham khảo, đã nằm trong tỷ giá", "Reference tax already factored into rate")}>
                      <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
                      <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 w-52 -translate-x-1/2 rounded-md border border-border bg-card px-3 py-2 text-xs font-normal leading-relaxed text-foreground opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus:opacity-100">
                        {t("Số Robux thuế là thông tin tham khảo; tỷ giá", "Tax amount is for reference; the rate of")} {formatPrice(robuxRate)}/R$ {t("đã dùng để tính tổng tiền.", "is used to calculate total price.")}
                      </span>
                    </span>
                  </span>
                  <span className="font-mono text-foreground">
                    {isValidRobux ? formatRobux(robloxFee) : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 text-sm">
                  <span className="text-muted-foreground">{t("Đơn giá", "Unit price")}</span>
                  <span className="font-mono text-foreground">{formatPrice(robuxRate)} / R$</span>
                </div>
                <div className="border-t border-border pt-4" aria-live="polite">
                  <div className="flex items-end justify-between gap-4">
                    <span className="font-semibold text-foreground">{t("Tổng thanh toán", "Total payment")}</span>
                    <span className="font-mono text-2xl font-bold text-primary sm:text-3xl">{formatPrice(total)}</span>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={sendOrderRequest}
                  disabled={!isValidUsername || !isValidRobux || submitting}
                  aria-busy={submitting}
                  className="h-12 w-full font-semibold"
                >
                  <Check data-icon="inline-start" aria-hidden="true" />
                  {submitting ? t("Đang xử lý thanh toán...", "Processing payment...") : t("Thanh toán & tạo đơn Robux", "Pay & create Robux order")}
                </Button>
                <div role="status" aria-live="polite" aria-atomic="true" className="min-h-5 text-sm leading-relaxed text-muted-foreground">
                  {notice}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t("Số dư sẽ được trừ khi tạo đơn; nếu đơn bị từ chối, hệ thống tự hoàn lại tiền vào số dư.", "Balance is deducted upon order creation; if rejected, funds are automatically refunded.")}
                </p>
                {orderMessage && (
                  <div>
                    <label htmlFor="order-message" className="font-mono text-xs font-semibold tracking-[0.1em] text-foreground">
                      {t("NỘI DUNG YÊU CẦU", "ORDER DETAILS")}
                    </label>
                    <textarea
                      id="order-message"
                      readOnly
                      rows={5}
                      value={orderMessage}
                      className="mt-2 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus:ring-ring"
                    />
                  </div>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  <a
                    href={DISCORD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t("Mở Discord hỗ trợ", "Open Discord support")}
                  </a>
                  <a
                    href="https://zalo.me/0987672604"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t("Hỗ trợ qua Zalo", "Support via Zalo")}
                  </a>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-border bg-card text-card-foreground shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">{t("Đơn Robux gần đây", "Recent Robux orders")}</CardTitle>
                <CardDescription className="leading-relaxed text-muted-foreground">
                  {t("Theo dõi trạng thái các đơn Robux của tài khoản bạn.", "Track the status of your Robux orders.")}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {!user ? (
                  <p className="rounded-lg border border-dashed border-border bg-background px-4 py-5 text-center text-sm leading-relaxed text-muted-foreground">
                    {t("Đăng nhập để xem lịch sử đơn Robux của bạn.", "Sign in to view your Robux order history.")}
                  </p>
                ) : loadingOrders ? (
                  <p className="rounded-lg border border-dashed border-border bg-background px-4 py-5 text-center text-sm text-muted-foreground">
                    {t("Đang tải đơn Robux...", "Loading Robux orders...")}
                  </p>
                ) : recentOrders.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border bg-background px-4 py-5 text-center text-sm leading-relaxed text-muted-foreground">
                    {t("Bạn chưa có đơn Robux nào.", "You have no Robux orders yet.")}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {recentOrders.map((item) => (
                      <div key={item.id} className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-foreground">{item.roblox_username}</span>
                          {renderStatusBadge(item.status)}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-muted-foreground">
                          <span className="font-mono">{formatRobux(item.robux_amount)}</span>
                          <span className="font-mono font-semibold text-primary">{formatPrice(item.total_price)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default RobuxAuto;
