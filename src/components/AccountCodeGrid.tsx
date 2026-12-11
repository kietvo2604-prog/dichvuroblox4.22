import { useState } from "react";
import { CheckCircle2, Eye, Hash, ShoppingCart, Sparkles, X, XCircle } from "lucide-react";
import { useStorePrefs } from "@/contexts/StorePrefsContext";

export type AccountCodeItem = {
  accountId: string;
  productId: string;
  code: string;
  title: string;
  price: number;
  imageUrl: string | null;
  note: string;
  isSold: boolean;
};

type AccountCodeGridProps = {
  items: AccountCodeItem[];
  onSelectBuy: (item: AccountCodeItem) => void;
};

export default function AccountCodeGrid({ items, onSelectBuy }: AccountCodeGridProps) {
  const { formatPrice, t } = useStorePrefs();
  const [previewItem, setPreviewItem] = useState<AccountCodeItem | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.accountId}
            className="neon-card group flex flex-col justify-between overflow-hidden rounded-2xl"
          >
            <div>
              {/* Ảnh acc + Badge mã số */}
              <div
                onClick={() => setPreviewItem(item)}
                className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden bg-slate-900"
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={`${item.code} - ${item.title}`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-red-950 p-3 text-center">
                    <Sparkles className="h-7 w-7 text-amber-400" />
                    <span className="mt-1 font-mono text-xs font-black text-white">
                      #{item.code}
                    </span>
                  </div>
                )}

                {/* Mã số góc trái */}
                <span className="btn-orange-red absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-black shadow">
                  <Hash className="h-3 w-3" />
                  {item.code}
                </span>

                {/* Trạng thái Chưa bán / Đã bán góc phải */}
                <span
                  className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase shadow ${
                    item.isSold
                      ? "bg-slate-800/90 text-slate-300"
                      : "bg-emerald-500 text-white"
                  }`}
                >
                  {item.isSold ? (
                    <>
                      <XCircle className="h-3 w-3" />
                      {t("Đã bán", "Sold")}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      {t("Chưa bán", "Available")}
                    </>
                  )}
                </span>
              </div>

              {/* Thông số chi tiết của mã acc */}
              <div className="space-y-2 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-orange-red font-mono text-xs font-black">
                    MÃ SỐ: #{item.code}
                  </span>
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    {t("Tự động 3s", "Instant")}
                  </span>
                </div>

                <p className="line-clamp-2 min-h-[38px] rounded-lg border border-border bg-background/70 px-2.5 py-1.5 text-xs font-medium text-foreground">
                  {item.note || item.title}
                </p>
              </div>
            </div>

            {/* Giá tiền & 2 nút Chi tiết / Mua mã này */}
            <div className="space-y-2.5 px-3.5 pb-3.5 pt-1">
              <div className="flex items-baseline justify-between border-t border-border pt-2">
                <span className="text-xs font-bold text-muted-foreground">
                  {t("Giá bán:", "Price:")}
                </span>
                <span className="text-orange-red text-base font-black">
                  {formatPrice(item.price)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-border bg-card py-2 text-xs font-extrabold text-foreground transition hover:border-red-400 hover:text-red-600"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{t("Xem ảnh", "Preview")}</span>
                </button>
                <button
                  type="button"
                  disabled={item.isSold}
                  onClick={() => onSelectBuy(item)}
                  className="btn-orange-red inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-extrabold uppercase disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  <span>{item.isSold ? t("Đã bán", "Sold") : t("Mua mã này", "Buy Code")}</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal xem nhanh thông số & ảnh mã số acc */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="btn-orange-red rounded px-2 py-0.5 font-mono text-xs font-black">
                  #{previewItem.code}
                </span>
                <h3 className="text-sm font-black uppercase text-foreground">
                  {previewItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {previewItem.imageUrl && (
                <div className="overflow-hidden rounded-xl border border-border bg-slate-950">
                  <img
                    src={previewItem.imageUrl}
                    alt={previewItem.code}
                    className="max-h-72 w-full object-contain"
                  />
                </div>
              )}

              <div className="rounded-xl border border-border bg-background/80 p-3.5 text-xs leading-relaxed text-foreground">
                <p className="mb-1 font-extrabold uppercase text-muted-foreground">
                  {t("Thông tin chi tiết tài khoản:", "Account Details:")}
                </p>
                <p className="whitespace-pre-line font-medium">
                  {previewItem.note || previewItem.title}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3">
                <div>
                  <span className="text-xs text-muted-foreground">{t("Giá mã số này:", "Price:")}</span>
                  <p className="text-orange-red text-xl font-black">
                    {formatPrice(previewItem.price)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={previewItem.isSold}
                  onClick={() => {
                    const chosen = previewItem;
                    setPreviewItem(null);
                    onSelectBuy(chosen);
                  }}
                  className="btn-orange-red inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-black uppercase disabled:opacity-45"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>
                    {previewItem.isSold
                      ? t("Mã này đã bán", "Already Sold")
                      : t(`Mua ngay #${previewItem.code}`, `Buy #${previewItem.code}`)}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
