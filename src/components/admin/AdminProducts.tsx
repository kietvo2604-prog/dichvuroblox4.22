import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Pencil, Trash2, Package, Eye, EyeOff, ChevronDown, ChevronUp, Search } from "lucide-react";
import { toast } from "sonner";
import ImagePasteUpload from "@/components/ImagePasteUpload";

type AccountAvailability = "ready" | "pre_order";

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  category: string;
  status: string;
  image_url?: string | null;
  product_type?: "account" | "boost";
  account_availability?: AccountAvailability | null;
};

type ProductAccount = {
  id: string;
  account_info: string;
  is_sold: boolean;
  created_at: string;
};

type Category = { id: string; name: string; slug: string };

const ZALO_PENDING_MESSAGE = "Vui lòng liên hệ zalo ad 0987672604 kèm mã đơn để được duyệt";

const maskPassword = (info: string) => {
  const parts = info.split(":");
  if (parts.length >= 2) {
    return parts[0] + ":" + "••••••••" + (parts.length > 2 ? ":" + parts.slice(2).map(() => "••••").join(":") : "");
  }
  return info;
};

const AdminProducts = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    price: 0,
    category: "Blox Fruits",
    status: "active",
    image_url: "",
    product_type: "account" as "account" | "boost",
    account_availability: "ready" as AccountAvailability,
    manual_stock: 0,
  });
  const [accountLines, setAccountLines] = useState("");
  const [expandedProduct, setExpandedProduct] = useState<string | null>(null);
  const [productAccounts, setProductAccounts] = useState<ProductAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");

  const fetchData = async () => {
    setLoading(true);
    const [prodRes, catRes] = await Promise.all([
      supabase.from("products").select("*").order("name", { ascending: true }),
      supabase.from("categories").select("*").order("name", { ascending: true }),
    ]);
    if (prodRes.error) {
      toast.error("Không tải được danh sách sản phẩm", { description: prodRes.error.message });
    }
    setProducts((prodRes.data as Product[]) || []);
    setCategories((catRes.data as Category[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchAccounts = async (productId: string) => {
    setLoadingAccounts(true);
    const { data } = await supabase
      .from("product_accounts")
      .select("*")
      .eq("product_id", productId)
      .order("created_at", { ascending: false });
    setProductAccounts((data as ProductAccount[]) || []);
    setLoadingAccounts(false);
  };

  const toggleExpand = async (productId: string) => {
    if (expandedProduct === productId) {
      setExpandedProduct(null);
      setProductAccounts([]);
    } else {
      setExpandedProduct(productId);
      await fetchAccounts(productId);
    }
  };

  const handleDeleteAccount = async (accountId: string, productId: string) => {
    if (!confirm("Xoá tài khoản này khỏi kho?")) return;
    await supabase.from("product_accounts").delete().eq("id", accountId);
    const { count } = await supabase
      .from("product_accounts")
      .select("*", { count: "exact", head: true })
      .eq("product_id", productId)
      .eq("is_sold", false);
    await supabase.from("products").update({ stock: count || 0 }).eq("id", productId);
    await fetchAccounts(productId);
    fetchData();
  };

  const resetForm = () => {
    setForm({
      name: "",
      description: "",
      price: 0,
      category: categories[0]?.name || "Blox Fruits",
      status: "active",
      image_url: "",
      product_type: "account",
      account_availability: "ready",
      manual_stock: 0,
    });
    setAccountLines("");
    setEditing(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!form.name.trim() || saving) return;
    setSaving(true);

    try {
      const isPreOrderAccount =
        form.product_type === "account" && form.account_availability === "pre_order";
      const resolvedAvailability: AccountAvailability | null =
        form.product_type === "account" ? form.account_availability : null;
      const normalizedStatus = form.status === "inactive" ? "inactive" : "active";

      if (editing) {
        let nextStock = editing.stock;
        if (form.product_type === "boost") {
          nextStock = 9999;
        } else if (isPreOrderAccount) {
          nextStock = Math.max(0, Number(form.manual_stock) || 0);
        }

        const updatePayload: Record<string, any> = {
          name: form.name.trim(),
          description: form.description,
          price: Number(form.price) || 0,
          category: form.category,
          status: normalizedStatus,
          image_url: form.image_url || null,
          product_type: form.product_type,
          account_availability: resolvedAvailability,
        };

        if (form.product_type === "boost" || isPreOrderAccount) {
          updatePayload.stock = nextStock;
        }

        let { error: updateError } = await supabase
          .from("products")
          .update(updatePayload)
          .eq("id", editing.id);

        // Nếu bảng chưa có cột product_type / account_availability thì thử cập nhật các cột cơ bản
        if (updateError && /column/i.test(updateError.message)) {
          const fallbackPayload: Record<string, any> = {
            name: form.name.trim(),
            description: form.description,
            price: Number(form.price) || 0,
            category: form.category,
            status: normalizedStatus,
            image_url: form.image_url || null,
          };
          if (form.product_type === "boost" || isPreOrderAccount) {
            fallbackPayload.stock = nextStock;
          }
          const retry = await supabase
            .from("products")
            .update(fallbackPayload)
            .eq("id", editing.id);
          updateError = retry.error;
        }

        if (updateError) {
          toast.error("Cập nhật sản phẩm thất bại", { description: updateError.message });
          setSaving(false);
          return;
        }

        if (form.product_type === "account" && form.account_availability === "ready" && accountLines.trim()) {
          const lines = accountLines.split("\n").map((l) => l.trim()).filter(Boolean);
          if (lines.length > 0) {
            const { error: accInsertError } = await supabase
              .from("product_accounts")
              .insert(lines.map((line) => ({ product_id: editing.id, account_info: line })) as any);

            if (accInsertError) {
              toast.error("Thêm tài khoản vào kho thất bại", { description: accInsertError.message });
              setSaving(false);
              return;
            }

            const { count } = await supabase
              .from("product_accounts")
              .select("*", { count: "exact", head: true })
              .eq("product_id", editing.id)
              .eq("is_sold", false);

            await supabase.from("products").update({ stock: count || 0 }).eq("id", editing.id);
          }
        }

        toast.success("Đã cập nhật sản phẩm!");
      } else {
        const initialStock =
          form.product_type === "boost"
            ? 9999
            : isPreOrderAccount
            ? Math.max(0, Number(form.manual_stock) || 0)
            : 0;

        const insertPayload: Record<string, any> = {
          name: form.name.trim(),
          description: form.description,
          price: Number(form.price) || 0,
          category: form.category,
          status: normalizedStatus,
          stock: initialStock,
          image_url: form.image_url || null,
          product_type: form.product_type,
          account_availability: resolvedAvailability,
        };

        let { data: newProduct, error: insertError } = await supabase
          .from("products")
          .insert(insertPayload)
          .select()
          .single();

        if (insertError && /column/i.test(insertError.message)) {
          const fallbackInsert = await supabase
            .from("products")
            .insert({
              name: form.name.trim(),
              description: form.description,
              price: Number(form.price) || 0,
              category: form.category,
              status: normalizedStatus,
              stock: initialStock,
              image_url: form.image_url || null,
            })
            .select()
            .single();
          newProduct = fallbackInsert.data;
          insertError = fallbackInsert.error;
        }

        if (insertError) {
          toast.error("Thêm sản phẩm thất bại", { description: insertError.message });
          setSaving(false);
          return;
        }

        if (newProduct && form.product_type === "account" && form.account_availability === "ready" && accountLines.trim()) {
          const lines = accountLines.split("\n").map((l) => l.trim()).filter(Boolean);
          if (lines.length > 0) {
            await supabase
              .from("product_accounts")
              .insert(lines.map((line) => ({ product_id: newProduct.id, account_info: line })) as any);
            await supabase.from("products").update({ stock: lines.length }).eq("id", newProduct.id);
          }
        }

        toast.success("Đã thêm sản phẩm mới!");
      }

      resetForm();
      await fetchData();
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (p: Product) => {
    const pType = (p.product_type as "account" | "boost") || "account";
    const avail: AccountAvailability = p.account_availability === "pre_order" ? "pre_order" : "ready";
    setForm({
      name: p.name,
      description: p.description || "",
      price: p.price,
      category: p.category,
      status: p.status === "inactive" ? "inactive" : "active",
      image_url: p.image_url || "",
      product_type: pType,
      account_availability: avail,
      manual_stock: p.stock || 0,
    });
    setAccountLines("");
    setEditing(p);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Xoá sản phẩm này?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) {
      toast.error("Xoá sản phẩm thất bại", { description: error.message });
      return;
    }
    toast.success("Đã xoá sản phẩm!");
    fetchData();
  };

  const formatVND = (n: number) => n.toLocaleString("vi-VN") + "đ";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-primary neon-text">QUẢN LÝ SẢN PHẨM</h1>
        <button
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="flex items-center gap-2 px-4 py-2 gradient-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" /> Thêm sản phẩm
        </button>
      </div>
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Tìm tên sản phẩm..."
          className="w-full bg-muted border border-border rounded-lg py-2 pl-9 pr-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
        />
      </div>

      {showForm && (
        <div className="bg-card border border-border rounded-xl p-6 neon-card animate-slide-up space-y-4">
          <h2 className="font-bold text-foreground">{editing ? "Sửa sản phẩm" : "Thêm sản phẩm mới"}</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">Tên sản phẩm</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">Danh mục</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">Giá (VNĐ)</label>
              <input
                type="number"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">Trạng thái</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
              >
                <option value="active">Đang bán</option>
                <option value="inactive">Ẩn</option>
              </select>
            </div>

            <div className={form.product_type === "account" ? "md:col-span-2 grid sm:grid-cols-2 gap-4" : ""}>
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">Loại sản phẩm</label>
                <select
                  value={form.product_type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      product_type: e.target.value as "account" | "boost",
                      account_availability: e.target.value === "account" ? form.account_availability : "ready",
                    })
                  }
                  className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
                >
                  <option value="account">Bán tài khoản</option>
                  <option value="boost">Cày thuê (khách nhập TK/MK khi đặt)</option>
                </select>
              </div>

              {form.product_type === "account" && (
                <div>
                  <label className="text-sm font-medium text-foreground mb-1 block">Tình trạng kho tài khoản</label>
                  <select
                    value={form.account_availability}
                    onChange={(e) => setForm({ ...form, account_availability: e.target.value as AccountAvailability })}
                    className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
                  >
                    <option value="ready">Tài khoản có sẵn</option>
                    <option value="pre_order">Tài khoản chưa có sẵn</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          <ImagePasteUpload
            value={form.image_url}
            onChange={(url) => setForm({ ...form, image_url: url })}
            label="Ảnh sản phẩm"
            placeholder="Dán ảnh hoặc nhập link..."
          />

          <div>
            <label className="text-sm font-medium text-foreground mb-1 block">Mô tả (mỗi dòng = 1 dòng mô tả)</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={6}
              placeholder={"Dòng 1\nDòng 2\nDòng 3"}
              className="w-full bg-muted border border-border rounded-lg py-3 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-base leading-relaxed resize-y"
            />
          </div>

          {form.product_type === "account" ? (
            form.account_availability === "ready" ? (
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">
                  <Package className="w-4 h-4 inline mr-1" /> Thêm tài khoản (mỗi dòng = 1 tài khoản riêng)
                </label>
                <textarea
                  value={accountLines}
                  onChange={(e) => setAccountLines(e.target.value)}
                  rows={5}
                  placeholder={"VD:\nuser1:pass1\nuser2:pass2\nuser3:pass3"}
                  className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm resize-none font-mono"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {accountLines.split("\n").filter((l) => l.trim()).length} tài khoản sẽ được thêm vào kho
                </p>
              </div>
            ) : (
              <div className="space-y-3 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
                <div>
                  <label className="text-sm font-medium text-foreground mb-1 block">Số lượng đăng lên shop</label>
                  <input
                    type="number"
                    min={0}
                    value={form.manual_stock}
                    onChange={(e) => setForm({ ...form, manual_stock: Math.max(0, Number(e.target.value)) })}
                    placeholder="Nhập số lượng..."
                    className="w-full max-w-xs bg-background border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm font-mono font-semibold"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  <b>Tài khoản chưa có sẵn:</b> ngoài shop sẽ hiện trạng thái <b>Chưa có sẵn</b>; khi khách đặt, đơn sẽ ở trạng thái <b>Chờ xử lý</b> với tin nhắn: <i>&ldquo;{ZALO_PENDING_MESSAGE}&rdquo;</i>.
                </p>
              </div>
            )
          ) : (
            <div className="bg-accent/10 border border-accent/30 rounded-lg p-3 text-xs text-foreground">
              <b>Cày thuê:</b> không cần nhập kho tài khoản. Khi khách đặt, hệ thống yêu cầu khách nhập TK/MK và lời nhắn — bạn xem & xử lý ở tab <b>Đơn cày thuê</b>.
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2.5 gradient-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {saving ? "Đang lưu..." : editing ? "Cập nhật" : "Thêm"}
            </button>
            <button
              onClick={resetForm}
              className="px-6 py-2.5 bg-muted text-muted-foreground rounded-lg text-sm font-semibold hover:bg-border transition-colors"
            >
              Huỷ
            </button>
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-xl overflow-hidden neon-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-left px-4 py-3 font-semibold text-foreground">Tên</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">Danh mục</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">Giá</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">Kho / Tình trạng</th>
                <th className="text-right px-4 py-3 font-semibold text-foreground">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-muted-foreground">
                    Đang tải...
                  </td>
                </tr>
              ) : (() => {
                const filtered = products.filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()));
                return filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-muted-foreground">
                      {searchQuery ? "Không tìm thấy sản phẩm" : "Chưa có sản phẩm"}
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => {
                    const isPreOrder = p.product_type !== "boost" && p.account_availability === "pre_order";
                    const isHidden = p.status === "inactive";
                    return (
                      <>
                        <tr key={p.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3 text-foreground font-medium max-w-[250px] truncate">
                            <div className="flex items-center gap-2">
                              <span className="truncate">{p.name}</span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                                  isHidden
                                    ? "bg-muted text-muted-foreground"
                                    : "bg-primary/15 text-primary"
                                }`}
                              >
                                {isHidden ? "Ẩn" : "Đang bán"}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{p.category}</td>
                          <td className="px-4 py-3 text-primary font-mono font-bold">{formatVND(p.price)}</td>
                          <td className="px-4 py-3 text-foreground">
                            <div className="flex items-center gap-2">
                              <span className={p.stock === 0 ? "text-destructive font-bold" : ""}>
                                {p.stock === 0 ? "Hết hàng" : p.stock}
                              </span>
                              {p.product_type !== "boost" && (
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                    isPreOrder ? "bg-amber-500/15 text-amber-500" : "bg-emerald-500/15 text-emerald-500"
                                  }`}
                                >
                                  {isPreOrder ? "Chưa có sẵn" : "Có sẵn"}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => toggleExpand(p.id)}
                                className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                                title="Xem tài khoản"
                              >
                                {expandedProduct === p.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </button>
                              <button
                                onClick={() => handleEdit(p)}
                                className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(p.id)}
                                className="p-2 rounded-lg hover:bg-muted transition-colors text-destructive"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {expandedProduct === p.id && (
                          <tr key={`${p.id}-accounts`}>
                            <td colSpan={5} className="bg-muted/20 px-4 py-3">
                              <div className="space-y-2">
                                <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                                  <Package className="w-4 h-4 text-primary" /> Danh sách tài khoản ({productAccounts.length})
                                </h4>
                                {loadingAccounts ? (
                                  <p className="text-xs text-muted-foreground">Đang tải...</p>
                                ) : productAccounts.length === 0 ? (
                                  <p className="text-xs text-muted-foreground">Chưa có tài khoản nào.</p>
                                ) : (
                                  <div className="max-h-60 overflow-y-auto space-y-1">
                                    {productAccounts.map((acc) => (
                                      <div
                                        key={acc.id}
                                        className="flex items-center justify-between bg-card border border-border rounded-lg px-3 py-2"
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <span
                                            className={`text-xs px-1.5 py-0.5 rounded font-bold ${
                                              acc.is_sold ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
                                            }`}
                                          >
                                            {acc.is_sold ? "Đã bán" : "Còn"}
                                          </span>
                                          <span className="text-xs font-mono text-foreground truncate">
                                            {showPasswords[acc.id] ? acc.account_info : maskPassword(acc.account_info)}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            onClick={() =>
                                              setShowPasswords((prev) => ({ ...prev, [acc.id]: !prev[acc.id] }))
                                            }
                                            className="p-1 rounded hover:bg-muted transition-colors text-muted-foreground"
                                            title="Hiện/ẩn mật khẩu"
                                          >
                                            {showPasswords[acc.id] ? (
                                              <EyeOff className="w-3.5 h-3.5" />
                                            ) : (
                                              <Eye className="w-3.5 h-3.5" />
                                            )}
                                          </button>
                                          {!acc.is_sold && (
                                            <button
                                              onClick={() => handleDeleteAccount(acc.id, p.id)}
                                              className="p-1 rounded hover:bg-muted transition-colors text-destructive"
                                              title="Xoá"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })
                );
              })()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminProducts;
