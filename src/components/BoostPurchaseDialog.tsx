import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Loader2, ShoppingCart, AlertTriangle } from "lucide-react";
import { useStorePrefs } from "@/contexts/StorePrefsContext";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  productName: string;
  price: string;
  onConfirm: (username: string, password: string, note: string) => void;
  buying: boolean;
}

const BoostPurchaseDialog = ({ open, onOpenChange, productName, price, onConfirm, buying }: Props) => {
  const { t } = useStorePrefs();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [note, setNote] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-primary">{t("Đặt dịch vụ cày thuê", "Order boosting service")}</DialogTitle>
          <DialogDescription>
            {t(productName)} &mdash; <span className="text-yellow-500 font-bold">{price}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-lg p-3">
            <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
            <p className="text-xs text-destructive">
              {t("Vui lòng", "Please")} <b>{t("TẮT bảo mật 2 lớp (2FA)", "DISABLE 2-Step Verification (2FA)")}</b>{" "}
              {t("trước khi gửi tài khoản cho admin để tránh đăng nhập thất bại.", "before sending account credentials so login does not fail.")}
            </p>
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground mb-1 block">
              {t("Tài khoản game", "Game account")}
            </label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t("Tên đăng nhập / email", "Username / email")}
              className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground mb-1 block">
              {t("Mật khẩu", "Password")}
            </label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("Mật khẩu (admin sẽ chỉ dùng để đăng nhập cày)", "Password (used only by admin to boost)")}
              className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm font-mono focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground mb-1 block">
              {t("Lời nhắn cho admin (tuỳ chọn)", "Note for admin (optional)")}
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder={t("VD: nhập mã dự phòng", "Ex: backup code")}
              className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm focus:outline-none focus:border-primary resize-none"
            />
          </div>
        </div>
        <DialogFooter className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={buying}
            className="px-4 py-2 bg-muted text-foreground rounded-lg text-sm font-semibold hover:bg-border transition-colors"
          >
            {t("Huỷ", "Cancel")}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(username.trim(), password.trim(), note.trim())}
            disabled={buying || !username.trim() || !password.trim()}
            className="flex items-center justify-center gap-2 px-4 py-2 gradient-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {buying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
            {buying ? t("Đang đặt...", "Placing...") : t("Xác nhận đặt", "Confirm Order")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BoostPurchaseDialog;
