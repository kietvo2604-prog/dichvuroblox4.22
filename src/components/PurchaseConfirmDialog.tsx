import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ShoppingCart, Loader2, AlertTriangle, Minus, Plus, Tag } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useStorePrefs } from "@/contexts/StorePrefsContext";

interface PurchaseConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productName: string;
  price: string;
  numericPrice: number;
  stock: number;
  onConfirm: (quantity: number, discountCode?: string) => void;
  buying: boolean;
}

const PurchaseConfirmDialog = ({
  open,
  onOpenChange,
  productName,
  numericPrice,
  stock,
  onConfirm,
  buying,
}: PurchaseConfirmDialogProps) => {
  const { formatPrice, t } = useStorePrefs();
  const [quantity, setQuantity] = useState(1);
  const [discountCode, setDiscountCode] = useState("");
  const [discountInfo, setDiscountInfo] = useState<any>(null);
  const [checkingCode, setCheckingCode] = useState(false);
  const [codeError, setCodeError] = useState("");

  useEffect(() => {
    if (open) {
      setQuantity(1);
      setDiscountCode("");
      setDiscountInfo(null);
      setCodeError("");
    }
  }, [open]);

  const totalBeforeDiscount = numericPrice * quantity;
  let discountAmount = 0;
  if (discountInfo) {
    if (discountInfo.discount_percent > 0) {
      discountAmount += Math.floor((totalBeforeDiscount * discountInfo.discount_percent) / 100);
    }
    if (discountInfo.discount_amount > 0) {
      discountAmount += discountInfo.discount_amount;
    }
  }
  const totalAfterDiscount = Math.max(0, totalBeforeDiscount - discountAmount);

  const handleApplyCode = async () => {
    if (!discountCode.trim()) return;
    setCheckingCode(true);
    setCodeError("");
    setDiscountInfo(null);

    const { data, error } = await supabase
      .from("discount_codes")
      .select("*")
      .eq("code", discountCode.trim().toUpperCase())
      .eq("is_active", true)
      .single();

    setCheckingCode(false);

    if (error || !data) {
      setCodeError(t("Mã giảm giá không hợp lệ", "Invalid discount code"));
      return;
    }

    if (data.max_uses && data.used_count >= data.max_uses) {
      setCodeError(t("Mã giảm giá đã hết lượt sử dụng", "Discount code usage limit reached"));
      return;
    }

    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      setCodeError(t("Mã giảm giá đã hết hạn", "Discount code has expired"));
      return;
    }

    if (data.min_order_amount > 0 && totalBeforeDiscount < data.min_order_amount) {
      setCodeError(`${t("Đơn tối thiểu", "Minimum order")} ${formatPrice(data.min_order_amount)}`);
      return;
    }

    setDiscountInfo(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <AlertTriangle className="w-5 h-5 text-accent" />
            {t("Xác nhận mua hàng", "Confirm Purchase")}
          </DialogTitle>
          <DialogDescription>
            {t(
              "Chọn số lượng và nhập mã giảm giá (nếu có). Số dư sẽ bị trừ ngay lập tức.",
              "Select quantity and enter a promo code if any. Your balance will be deducted immediately."
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="bg-muted border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-1 font-semibold">{t("Sản phẩm:", "Product:")}</p>
            <p className="text-sm text-foreground font-medium">{t(productName)}</p>
          </div>

          {/* Quantity selector */}
          <div className="bg-muted border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-2 font-semibold">
              {t("Số lượng:", "Quantity:")} ({t("tối đa", "max")} {stock})
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center hover:bg-border transition-colors disabled:opacity-50"
              >
                <Minus className="w-4 h-4 text-foreground" />
              </button>
              <input
                type="number"
                value={quantity}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(stock, Number(e.target.value) || 1));
                  setQuantity(v);
                }}
                min={1}
                max={stock}
                className="w-16 text-center bg-card border border-border rounded-lg py-1.5 text-foreground font-bold text-sm focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setQuantity(Math.min(stock, quantity + 1))}
                disabled={quantity >= stock}
                className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center hover:bg-border transition-colors disabled:opacity-50"
              >
                <Plus className="w-4 h-4 text-foreground" />
              </button>
            </div>
          </div>

          {/* Discount code */}
          <div className="bg-muted border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-2 font-semibold flex items-center gap-1">
              <Tag className="w-3 h-3" /> {t("Mã giảm giá", "Discount Code")}
            </p>
            <div className="flex gap-2">
              <input
                value={discountCode}
                onChange={(e) => { setDiscountCode(e.target.value); setDiscountInfo(null); setCodeError(""); }}
                placeholder={t("Nhập mã...", "Enter code...")}
                className="flex-1 bg-card border border-border rounded-lg py-2 px-3 text-foreground text-sm uppercase focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={handleApplyCode}
                disabled={checkingCode || !discountCode.trim()}
                className="px-3 py-2 gradient-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {checkingCode ? "..." : t("Áp dụng", "Apply")}
              </button>
            </div>
            {codeError && <p className="text-xs text-destructive mt-1">{codeError}</p>}
            {discountInfo && (
              <p className="text-xs text-primary mt-1 font-semibold">
                {t("Giảm", "Discount")}{" "}
                {discountInfo.discount_percent > 0 ? `${discountInfo.discount_percent}%` : ""}
                {discountInfo.discount_percent > 0 && discountInfo.discount_amount > 0 ? " + " : ""}
                {discountInfo.discount_amount > 0 ? formatPrice(discountInfo.discount_amount) : ""}
              </p>
            )}
          </div>

          {/* Total */}
          <div className="bg-muted border border-border rounded-lg p-4">
            <p className="text-xs text-muted-foreground mb-1 font-semibold">{t("Tổng tiền:", "Total:")}</p>
            {discountAmount > 0 ? (
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground line-through">{formatPrice(totalBeforeDiscount)}</p>
                <p className="text-lg font-display font-bold text-primary">{formatPrice(totalAfterDiscount)}</p>
                <p className="text-xs text-primary">
                  {t("Tiết kiệm", "Save")} {formatPrice(discountAmount)}
                </p>
              </div>
            ) : (
              <p className="text-lg font-display font-bold text-destructive">{formatPrice(totalBeforeDiscount)}</p>
            )}
          </div>
        </div>
        <DialogFooter className="flex gap-2 sm:gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={buying}
            className="px-4 py-2 bg-muted text-foreground rounded-lg text-sm font-semibold hover:bg-border transition-colors"
          >
            {t("Huỷ bỏ", "Cancel")}
          </button>
          <button
            type="button"
            onClick={() => { onConfirm(quantity, discountInfo ? discountCode.trim().toUpperCase() : undefined); }}
            disabled={buying}
            className="flex items-center gap-2 px-4 py-2 gradient-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {buying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
            {buying ? t("Đang xử lý...", "Processing...") : `${t("Xác nhận mua", "Confirm Buy")} (${quantity})`}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PurchaseConfirmDialog;
