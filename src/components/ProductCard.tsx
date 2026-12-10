import { useState } from "react";
import { ShoppingCart, Eye, Loader2, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import PurchaseConfirmDialog from "./PurchaseConfirmDialog";
import BoostPurchaseDialog from "./BoostPurchaseDialog";

const ZALO_PENDING_MESSAGE = "Vui lòng liên hệ zalo ad 0987672604 kèm mã đơn để được duyệt";

interface ProductCardProps {
  id?: string;
  name: string;
  price: string;
  numericPrice?: number;
  stock: number;
  description: string;
  product_type?: string;
  account_availability?: string | null;
}

const ProductCard = ({
  id,
  name,
  price,
  numericPrice,
  stock,
  description,
  product_type,
  account_availability,
}: ProductCardProps) => {
  const { user } = useAuth();
  const { t } = useStorePrefs();
  const { toast } = useToast();
  const [buying, setBuying] = useState(false);
  const [showAccDialog, setShowAccDialog] = useState(false);
  const [purchasedQuantity, setPurchasedQuantity] = useState(0);
  const [purchasedOrderCode, setPurchasedOrderCode] = useState("");
  const [purchasedOrderId, setPurchasedOrderId] = useState("");
  const [purchasedIsPreOrder, setPurchasedIsPreOrder] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showBoost, setShowBoost] = useState(false);
  const [showInsufficientBalance, setShowInsufficientBalance] = useState(false);
  const isBoost = product_type === "boost";
  const isPreOrderAccount = !isBoost && account_availability === "pre_order";

  const tags = description
    .split("\n")
    .map((l) => l.trim())
    .filter((line) => Boolean(line) && !/^https?:\/\//i.test(line))
    .slice(0, 1);

  const handleInsufficientBalance = (errorMsg: string) => {
    if (errorMsg.includes("không đủ") || errorMsg.includes("Số dư")) {
      setShowInsufficientBalance(true);
      return true;
    }
    return false;
  };

  const handleBoostBuy = async (username: string, password: string, note: string) => {
    if (!user || !id) return;
    if (!username || !password) {
      toast({ title: t("Vui lòng nhập tài khoản và mật khẩu", "Please enter username and password"), variant: "destructive" });
      return;
    }
    setBuying(true);
    const { data, error } = await supabase.rpc("purchase_boost" as any, {
      p_user_id: user.id,
      p_product_id: id,
      p_username: username,
      p_password: password,
      p_note: note,
    });
    setBuying(false);
    if (error) {
      if (handleInsufficientBalance(error.message)) return;
      toast({ title: t("Lỗi", "Error"), description: error.message, variant: "destructive" });
      return;
    }
    const r = data as any;
    if (!r?.success) {
      if (r?.error && handleInsufficientBalance(r.error)) return;
      toast({ title: r?.error || t("Đặt thất bại", "Order failed"), variant: "destructive" });
      return;
    }
    setShowBoost(false);
    toast({ title: t("Đã đặt dịch vụ cày thuê!", "Boosting order placed!"), description: `${t("Mã đơn", "Order ID")}: ${r.order_code}` });
    window.location.href = "/lich-su-cay-thue";
  };

  const handleBuy = async (quantity: number, discountCode?: string) => {
    if (!user) {
      toast({ title: t("Vui lòng đăng nhập", "Please sign in"), variant: "destructive" });
      return;
    }
    if (!id) {
      toast({ title: t("Lỗi sản phẩm", "Product error"), variant: "destructive" });
      return;
    }
    if (stock <= 0) {
      toast({ title: t("Hết hàng", "Out of stock"), variant: "destructive" });
      return;
    }
    setBuying(true);
    setShowConfirm(false);

    const { data, error } = await supabase.rpc("purchase_product_batch", {
      p_user_id: user.id,
      p_product_id: id,
      p_quantity: quantity,
      p_discount_code: discountCode || null,
    });

    if (error) {
      if (handleInsufficientBalance(error.message)) {
        setBuying(false);
        return;
      }
      toast({ title: t("Lỗi", "Error"), description: error.message, variant: "destructive" });
      setBuying(false);
      return;
    }

    const result = data as any;
    if (!result.success) {
      if (result.error && handleInsufficientBalance(result.error)) {
        setBuying(false);
        return;
      }
      toast({ title: result.error || t("Mua hàng thất bại", "Purchase failed"), variant: "destructive" });
      setBuying(false);
      return;
    }

    if (isPreOrderAccount && result.order_id) {
      await supabase
        .from("orders")
        .update({ status: "pending", admin_note: ZALO_PENDING_MESSAGE } as any)
        .eq("id", result.order_id);
    }

    setBuying(false);
    setPurchasedQuantity(result.quantity || quantity);
    setPurchasedOrderCode(result.order_code);
    setPurchasedOrderId(result.order_id);
    setPurchasedIsPreOrder(isPreOrderAccount);
    setShowAccDialog(true);
  };

  return (
    <>
      <div className={`group flex min-h-48 flex-col rounded-lg border bg-card p-4 transition-shadow hover:shadow-md ${isBoost ? "border-accent/50" : "border-border"}`}>
        <div className="flex flex-col gap-2.5">
          <h3 className="line-clamp-2 text-sm font-bold leading-relaxed text-foreground transition-colors group-hover:text-primary">
            {t(name)}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            <span className={`inline-flex items-center rounded-sm px-2 py-1 text-xs font-bold text-accent-foreground ${isBoost ? "bg-accent" : stock > 0 ? "bg-accent" : "bg-destructive text-destructive-foreground"}`}>
              {isBoost ? t("Nhận đơn cày thuê", "Boosting available") : `${t("Kho hàng:", "In stock:")} ${stock.toLocaleString("vi-VN")}`}
            </span>
            {!isBoost && stock > 0 && (
              <span
                className={`inline-flex items-center rounded-sm px-2 py-1 text-xs font-bold border ${
                  isPreOrderAccount
                    ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                    : "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                }`}
              >
                {isPreOrderAccount ? t("Đợi giao", "Pre-order") : t("Có sẵn", "Ready")}
              </span>
            )}
            {!isBoost && stock <= 0 && (
              <span className="inline-flex items-center rounded-sm bg-muted px-2 py-1 text-xs font-bold text-muted-foreground">
                {t("Hết hàng", "Out of stock")}
              </span>
            )}
          </div>
          <p className="text-base font-extrabold leading-tight text-primary">
            {user ? price : t("Đăng nhập", "Sign In")}
          </p>
          {tags.length > 0 && (
            <p className="line-clamp-1 text-xs leading-relaxed text-muted-foreground">&raquo; {t(tags[0])}</p>
          )}
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
          {id ? (
            <Link to={`/san-pham/${id}`} className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg bg-muted border border-border hover:bg-border transition-colors text-xs font-semibold text-foreground">
              <Eye className="w-3.5 h-3.5" /> {t("Chi tiết", "Details")}
            </Link>
          ) : <span />}
          {user ? (
            <button
              type="button"
              onClick={() => (isBoost ? setShowBoost(true) : setShowConfirm(true))}
              disabled={buying || (!isBoost && stock <= 0)}
              className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-xs font-bold disabled:opacity-50"
            >
              {buying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShoppingCart className="w-3.5 h-3.5" />}
              {buying ? "..." : !isBoost && stock <= 0 ? t("Hết", "Sold Out") : isBoost ? t("Đặt cày", "Order Boost") : isPreOrderAccount ? t("Đặt trước", "Pre-Order") : t("Mua ngay", "Buy Now")}
            </button>
          ) : (
            <Link to="/dang-nhap" className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-xs font-bold">
              <ShoppingCart className="w-3.5 h-3.5" /> {t("Đăng nhập", "Sign In")}
            </Link>
          )}
        </div>
      </div>

      <PurchaseConfirmDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        productName={name}
        price={price}
        numericPrice={numericPrice || 0}
        stock={stock}
        onConfirm={handleBuy}
        buying={buying}
      />

      <BoostPurchaseDialog
        open={showBoost}
        onOpenChange={setShowBoost}
        productName={name}
        price={price}
        onConfirm={handleBoostBuy}
        buying={buying}
      />

      {showAccDialog && (
        <Dialog open={showAccDialog} onOpenChange={setShowAccDialog}>
          <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
            <DialogHeader>
              <DialogTitle className="text-primary flex items-center gap-2">
                {purchasedIsPreOrder ? t("Đơn hàng đang chờ xử lý", "Order pending") : t("Mua hàng thành công!", "Purchase successful!")}
              </DialogTitle>
              <DialogDescription>
                {purchasedIsPreOrder
                  ? t(ZALO_PENDING_MESSAGE)
                  : t("Đơn hàng đã được tạo. Xem chi tiết đơn hàng để lấy thông tin tài khoản.", "Order created. View order details to get account info.")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="bg-muted border border-border rounded-lg p-4">
                <p className="text-xs text-muted-foreground mb-1 font-semibold">{t("Sản phẩm:", "Product:")}</p>
                <p className="text-sm text-foreground font-medium">{t(name)} (x{purchasedQuantity})</p>
              </div>
              <div className="bg-muted border border-border rounded-lg p-4">
                <p className="text-xs text-muted-foreground mb-1 font-semibold">{t("Mã đơn:", "Order ID:")}</p>
                <p className="text-sm text-primary font-mono font-bold">{purchasedOrderCode}</p>
              </div>
              {purchasedIsPreOrder ? (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 space-y-1.5">
                  <p className="text-xs font-bold text-amber-500">{t("Hướng dẫn nhận tài khoản:", "Account delivery guide:")}</p>
                  <p className="text-xs text-foreground">{t(ZALO_PENDING_MESSAGE)}.</p>
                  <a
                    href="https://zalo.me/0987672604"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block pt-1 text-xs font-bold text-primary underline"
                  >
                    {t("Mở Zalo Admin (0987672604)", "Open Zalo Admin (0987672604)")} &rarr;
                  </a>
                </div>
              ) : (
                <div className="bg-muted border border-border rounded-lg p-4">
                  <p className="text-xs text-muted-foreground mb-1 font-semibold">{t("Thông tin tài khoản:", "Account info:")}</p>
                  <p className="text-sm text-muted-foreground">●●●●●●●● ({t("đã ẩn", "hidden")})</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('Bấm "Xem chi tiết" để xem thông tin tài khoản đầy đủ.', 'Click "View details" to see full account info.')}
                  </p>
                </div>
              )}
            </div>
            <DialogFooter className="flex flex-col sm:flex-row gap-2">
              <Link to={`/don-hang/${purchasedOrderId}`} onClick={() => setShowAccDialog(false)} className="flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity">
                <Eye className="w-4 h-4" /> {t("Xem chi tiết", "View details")}
              </Link>
              <button type="button" onClick={() => { setShowAccDialog(false); window.location.reload(); }} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity">
                {t("Mua thêm", "Buy more")}
              </button>
              <Link to="/lich-su-mua" onClick={() => setShowAccDialog(false)} className="px-4 py-2 bg-muted text-foreground rounded-lg text-sm font-semibold hover:bg-border transition-colors text-center">
                {t("Lịch sử giao dịch", "Order history")}
              </Link>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={showInsufficientBalance} onOpenChange={setShowInsufficientBalance}>
        <DialogContent className="sm:max-w-sm max-w-[90%] rounded-2xl p-6 text-center bg-white dark:bg-white border-0 shadow-2xl">
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            <DialogTitle className="text-lg font-bold text-gray-900">
              {t("Số dư không đủ, vui lòng nạp thêm", "Insufficient balance, please top up")}
            </DialogTitle>
<Dialog open={showInsufficientBalance} onOpenChange={setShowInsufficientBalance}>
        <DialogContent className="sm:max-w-sm max-w-[90%] rounded-2xl p-6 text-center bg-white dark:bg-white border-0 shadow-2xl">
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            <DialogTitle className="text-lg font-bold text-gray-900">
              {t("Số dư không đủ, vui lòng nạp thêm", "Insufficient balance, please top up")}
            </DialogTitle>
            <button
              type="button"
              onClick={() => setShowInsufficientBalance(false)}
              className="w-full py-3 bg-blue-600 text-white rounded-xl text-base font-semibold hover:bg-blue-700 transition-colors"
            >
              OK
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ProductCard;
