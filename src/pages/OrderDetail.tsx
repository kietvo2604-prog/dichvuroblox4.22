import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import {
  ArrowLeft,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Clock,
  Lock,
  Calendar,
  CreditCard,
  Package,
  FileText,
  Download,
  ExternalLink,
} from "lucide-react";

const formatVND = (n: number) => n.toLocaleString("vi-VN") + "đ";
const ZALO_PENDING_MESSAGE = "Vui lòng liên hệ zalo ad 0987672604 kèm mã đơn để được duyệt";

type Order = Database["public"]["Tables"]["orders"]["Row"] & {
  admin_note?: string | null;
};

const OrderDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!user || !id) return;
    const fetchOrder = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .single();
      setOrder(data as Order | null);
      setLoading(false);
    };
    void fetchOrder();
  }, [user, id]);

  const handleCopy = async (text: string, index?: number) => {
    await navigator.clipboard.writeText(text);
    if (index !== undefined) {
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } else {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    }
  };

  const handleCopyOrderCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDownloadFile = (type: "txt" | "csv", content: string, orderCode: string) => {
    const fileContent =
      type === "csv"
        ? "STT,Thong_tin_tai_khoan\n" +
          content
            .split("\n")
            .filter((l) => l.trim())
            .map((line, idx) => `${idx + 1},"${line.replace(/"/g, '""')}"`)
            .join("\n")
        : content;
    const blob = new Blob([fileContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${orderCode || "tai-khoan"}.${type}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar />
        <Header />
        <main className="container mx-auto px-4 py-16 text-center">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">Vui lòng đăng nhập.</p>
          <a href="/dang-nhap" className="inline-block px-6 py-3 gradient-primary text-primary-foreground font-semibold rounded-lg text-sm">
            Đăng nhập
          </a>
        </main>
        <Footer />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar />
        <Header />
        <main className="container mx-auto px-4 py-16 text-center">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">Không tìm thấy đơn hàng.</p>
          <Link to="/lich-su-mua" className="inline-block px-6 py-3 gradient-primary text-primary-foreground font-semibold rounded-lg text-sm">
            Quay lại lịch sử
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const displayOrderCode = order.order_code || order.id.slice(0, 10).toUpperCase();
  const accountInfo = order.account_info || "";
  const lines = accountInfo.split("\n").filter((l: string) => l.trim());
  const quantity = lines.length || 1;
  const isPending = order.status === "pending";
  const isProcessing = order.status === "processing";
  const isCancelled = order.status === "cancelled";
  const isCompleted = order.status === "completed";

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <Header />

      <main className="container mx-auto px-4 py-6 max-w-3xl space-y-5">
        {/* Quay lại */}
        <Link
          to="/lich-su-mua"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Quay lại danh sách
        </Link>

        {/* Card chính */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-lg">
          {/* Header - Mã đơn hàng */}
          <div className="bg-gradient-to-r from-primary/10 to-secondary/10 px-6 py-5 border-b border-border">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h1 className="font-bold text-lg text-foreground">Chi tiết đơn hàng</h1>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-mono font-semibold text-foreground">#{displayOrderCode}</span>
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/30" />
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(order.created_at).toLocaleDateString("vi-VN")}
                    </span>
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/30" />
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(order.created_at).toLocaleTimeString("vi-VN")}
                    </span>
                  </div>
                </div>
              </div>

              {isCompleted && (
                <div className="px-3 py-1 rounded-full bg-green-500/10 border border-green-500/30">
                  <span className="text-xs font-semibold text-green-500 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                    Hoàn thành
                  </span>
                </div>
              )}
              {isPending && (
                <div className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30">
                  <span className="text-xs font-semibold text-amber-500 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    Chờ xử lý
                  </span>
                </div>
              )}
              {isProcessing && (
                <div className="px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30">
                  <span className="text-xs font-semibold text-blue-500 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    Đang xử lý
                  </span>
                </div>
              )}
              {isCancelled && (
                <div className="px-3 py-1 rounded-full bg-destructive/10 border border-destructive/30">
                  <span className="text-xs font-semibold text-destructive flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-destructive" />
                    Đã hủy
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Nội dung */}
          <div className="p-6 space-y-6">
            {/* Thông báo chờ duyệt Zalo nếu đơn đang Chờ xử lý */}
            {isPending && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Clock className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-amber-500">Đơn hàng đang chờ duyệt</p>
                    <p className="text-sm text-foreground">
                      {order.admin_note || ZALO_PENDING_MESSAGE}.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyOrderCode(displayOrderCode)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-background border border-border text-xs font-semibold text-foreground hover:border-primary/40 transition-colors"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
                    {copiedCode ? "Đã sao chép mã đơn!" : `Sao chép mã đơn: ${displayOrderCode}`}
                  </button>
                  <a
                    href="https://zalo.me/0987672604"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg gradient-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Liên hệ Zalo Admin (0987672604)
                  </a>
                </div>
              </div>
            )}

            {/* Thông tin sản phẩm */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <Package className="w-4 h-4" />
                Thông tin sản phẩm
              </h2>
              <div className="bg-muted/30 rounded-xl p-4 border border-border">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-foreground text-base">{order.product_name}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {order.product_category}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      {isPending ? (
                        <span className="text-xs bg-amber-500/15 text-amber-500 px-2.5 py-0.5 rounded-full font-medium">
                          ⏳ Chờ xử lý (liên hệ Zalo duyệt)
                        </span>
                      ) : isCancelled ? (
                        <span className="text-xs bg-destructive/15 text-destructive px-2.5 py-0.5 rounded-full font-medium">
                          ✕ Đơn đã hủy
                        </span>
                      ) : (
                        <span className="text-xs bg-green-500/10 text-green-500 px-2.5 py-0.5 rounded-full font-medium">
                          ✓ Giao ngay
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm text-muted-foreground">Số lượng</p>
                    <p className="font-bold text-lg text-foreground">x{quantity}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Thông tin thanh toán */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <CreditCard className="w-4 h-4" />
                Thông tin thanh toán
              </h2>
              <div className="bg-muted/30 rounded-xl p-4 border border-border">
                <div className="flex justify-between py-1.5">
                  <span className="text-sm text-muted-foreground">Giá gốc</span>
                  <span className="text-sm text-foreground">{formatVND(order.price)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-t border-border/50">
                  <span className="text-sm font-semibold text-foreground">Tổng thanh toán</span>
                  <span className="text-lg font-bold text-primary">{formatVND(order.price)}</span>
                </div>
              </div>
            </div>

            {/* Thông tin tài khoản */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  Thông tin tài khoản
                </h2>
                <span className="text-xs text-muted-foreground">{quantity} tài khoản</span>
              </div>

              {accountInfo ? (
                <div className="bg-muted/30 rounded-xl p-4 border border-border space-y-3">
                  <div className="space-y-2">
                    {lines.map((line: string, i: number) => (
                      <div
                        key={i}
                        className="bg-background/80 border border-border rounded-lg p-3 flex items-start justify-between gap-3 hover:border-primary/30 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="text-xs font-bold text-primary shrink-0 w-6 pt-0.5">
                            #{i + 1}
                          </span>
                          <span className="text-sm font-mono leading-relaxed text-foreground whitespace-pre-wrap [overflow-wrap:anywhere] min-w-0 flex-1">
                            {line}
                          </span>
                        </div>
                        <button
                          onClick={() => handleCopy(line, i)}
                          className="inline-flex size-10 items-center justify-center rounded-md hover:bg-primary/10 transition-colors shrink-0"
                          aria-label={`Sao chép thông tin tài khoản ${i + 1}`}
                          title="Sao chép"
                        >
                          {copiedIndex === i ? (
                            <Check className="w-4 h-4 text-primary" />
                          ) : (
                            <Copy className="w-4 h-4 text-muted-foreground hover:text-primary transition-colors" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-border/50">
                    <button
                      onClick={() => handleCopy(accountInfo)}
                      className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity"
                    >
                      {copiedAll ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copiedAll ? "Đã sao chép tất cả!" : "Sao chép tất cả"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadFile("txt", accountInfo, displayOrderCode)}
                      className="flex items-center gap-2 px-4 py-2 bg-muted text-foreground rounded-lg text-sm font-semibold hover:bg-border transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Xuất TXT
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadFile("csv", accountInfo, displayOrderCode)}
                      className="flex items-center gap-2 px-4 py-2 bg-muted text-foreground rounded-lg text-sm font-semibold hover:bg-border transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Xuất CSV
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-muted/30 rounded-xl p-6 text-center border border-border space-y-2">
                  <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                  <p className="text-sm font-medium text-foreground">Chưa có thông tin tài khoản</p>
                  <p className="text-xs text-muted-foreground">
                    {isPending
                      ? `${order.admin_note || ZALO_PENDING_MESSAGE} (Mã đơn: ${displayOrderCode}).`
                      : "Vui lòng liên hệ admin để được hỗ trợ."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default OrderDetail;
