import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client"; // đổi theo đường dẫn supabase client của bạn

export interface EditableProduct {
  id: string;
  title: string;
  price?: number;
  stock_count?: number;
  status?: string;
  description?: string | null;
}

interface BulkEditProductsDialogProps {
  selectedIds: string[];
  onClose: () => void;
  onSuccess: () => void;
}

export function BulkEditProductsDialog({
  selectedIds,
  onClose,
  onSuccess,
}: BulkEditProductsDialogProps) {
  // Cờ quyết định có cập nhật từng trường hay không (tránh ghi đè những ô không muốn đổi)
  const [updateStatus, setUpdateStatus] = useState(false);
  const [status, setStatus] = useState("active");

  const [updateStock, setUpdateStock] = useState(false);
  const [stockMode, setStockMode] = useState<"set" | "add">("set");
  const [stockValue, setStockValue] = useState<number>(0);

  const [updateDescription, setUpdateDescription] = useState(false);
  const [description, setDescription] = useState("");

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (selectedIds.length === 0) return null;

  const handleApplyBulkUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!updateStatus && !updateStock && !updateDescription) {
      setErrorMsg("Hãy tích chọn ít nhất một trường (Trạng thái, Số lượng, Mô tả...) để áp dụng.");
      return;
    }

    setSaving(true);
    try {
      if (stockMode === "add" && updateStock) {
        // Cộng/trừ số lượng theo từng sản phẩm hiện có
        const { data: rows, error: fetchErr } = await supabase
          .from("products")
          .select("id, stock_count")
          .in("id", selectedIds);

        if (fetchErr) throw fetchErr;

        for (const item of rows ?? []) {
          const nextStock = Math.max(0, Number(item.stock_count ?? 0) + Number(stockValue));
          const payload: Record<string, unknown> = { stock_count: nextStock };
          if (updateStatus) payload.status = status;
          if (updateDescription) payload.description = description;

          const { error: updErr } = await supabase
            .from("products")
            .update(payload)
            .eq("id", item.id);
          if (updErr) throw updErr;
        }
      } else {
        // Cập nhật đồng loạt cho toàn bộ ID đã chọn
        const payload: Record<string, unknown> = {};
        if (updateStatus) payload.status = status;
        if (updateStock) payload.stock_count = Math.max(0, Number(stockValue));
        if (updateDescription) payload.description = description;

        const { error } = await supabase
          .from("products")
          .update(payload)
          .in("id", selectedIds);

        if (error) throw error;
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Cập nhật hàng loạt thất bại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-5 text-card-foreground shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">
            Chỉnh sửa {selectedIds.length} sản phẩm đã chọn
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-sm opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleApplyBulkUpdate} className="space-y-4">
          {/* Trạng thái */}
          <div className="rounded-lg border border-border p-3 space-y-2">
            <label className="flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={updateStatus}
                onChange={(e) => setUpdateStatus(e.target.checked)}
              />
              <span>Đổi trạng thái</span>
            </label>
            {updateStatus && (
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="active">Đang bán (active)</option>
                <option value="inactive">Tạm ẩn (inactive)</option>
                <option value="out_of_stock">Hết hàng (out_of_stock)</option>
              </select>
            )}
          </div>

          {/* Số lượng */}
          <div className="rounded-lg border border-border p-3 space-y-2">
            <label className="flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={updateStock}
                onChange={(e) => setUpdateStock(e.target.checked)}
              />
              <span>Đổi số lượng / kho</span>
            </label>
            {updateStock && (
              <div className="flex gap-2">
                <select
                  value={stockMode}
                  onChange={(e) => setStockMode(e.target.value as "set" | "add")}
                  className="rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                >
                  <option value="set">Đặt thành</option>
                  <option value="add">Cộng / trừ thêm</option>
                </select>
                <input
                  type="number"
                  value={stockValue}
                  onChange={(e) => setStockValue(Number(e.target.value))}
                  className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          {/* Mô tả */}
          <div className="rounded-lg border border-border p-3 space-y-2">
            <label className="flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={updateDescription}
                onChange={(e) => setUpdateDescription(e.target.checked)}
              />
              <span>Đổi mô tả</span>
            </label>
            {updateDescription && (
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Nhập mô tả chung cho các sản phẩm đã chọn..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            )}
          </div>

          {errorMsg && <p className="text-sm text-red-500">{errorMsg}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2 text-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : `Áp dụng (${selectedIds.length})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
