import { useState, useEffect, useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AccountSidebar from "@/components/AccountSidebar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { ArrowLeft, ShoppingCart, Loader2, AlertCircle, Clock, Pencil, Save, X, ImagePlus, CheckCircle2, ImageOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import PurchaseConfirmDialog from "@/components/PurchaseConfirmDialog";
import BoostPurchaseDialog from "@/components/BoostPurchaseDialog";

const IMAGE_URL_REGEX = /https?:\/\/[^\s]+\.(?:png|jpg|jpeg|gif|webp|svg)(?:\?[^\s]*)?/gi;
const ZALO_PENDING_MESSAGE = "Vui lòng liên hệ zalo ad 0987672604 kèm mã đơn để được duyệt";

const ProductImage = ({ src, alt }: { src?: string | null; alt: string }) => {
  const { t } = useStorePrefs();
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  useEffect(() => { setLoaded(false); setErrored(false); }, [src]);

  return (
    <div className="relative w-full aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-muted to-muted/50 border border-border">
      {!src || errored ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <ImageOff className="w-10 h-10" />
          <span className="text-xs">{t("Không có ảnh", "No image")}</span>
        </div>
      ) : (
        <>
          {!loaded && (
            <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-muted via-muted/70 to-muted" />
          )}
          <img
            key={src}
            src={src}
            alt={alt}
            loading="eager"
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
            className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        </>
      )}
    </div>
  );
};

const DescriptionWithImages = ({ text }: { text: string }) => {
  const { t } = useStorePrefs();
  const tokens: Array<{ type: "text" | "image"; value: string }> = [];
  let lastIndex = 0;
  const regex = new RegExp(IMAGE_URL_REGEX.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIndex) tokens.push({ type: "text", value: text.slice(lastIndex, m.index) });
    tokens.push({ type: "image", value: m[0] });
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < text.length) tokens.push({ type: "text", value: text.slice(lastIndex) });

  return (
    <div className="space-y-2">
      {tokens.map((tok, i) => {
        if (tok.type === "image") {
          return (
            <a key={i} href={tok.value} target="_blank" rel="noopener noreferrer" className="block my-2">
              <img src={tok.value} alt={t("Ảnh sản phẩm", "Product image")} className="max-w-full rounded-lg border border-border max-h-72 object-contain" />
            </a>
          );
        }
        const lines = tok.value.split("\n").map((l) => l.trim()).filter(Boolean);
        if (!lines.length) return null;
        return (
          <ul key={i} className="space-y-1.5">
            {lines.map((line, j) => (
              <li key={j} className="flex items-start gap-2 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <span className="leading-snug">{t(line)}</span>
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );
};

const ProductDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { formatPrice, t } = useStorePrefs();
  const { toast } = useToast();
  const [product, setProduct] = useState<any>(null);
  const [soldCount, setSoldCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showBoost, setShowBoost] = useState(false);
  const [buying, setBuying] = useState(false);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const navigate = useNavigate();

  const isPreOrderAccount =
    product?.product_type !== "boost" && product?.account_availability === "pre_order";

  const gallery = useMemo<string[]>(() => {
    if (!product) return [];
    const urls: string[] = [];
    if (product.image_url) urls.push(product.image_url);
    const desc: string = product.description || "";
    const found = desc.match(IMAGE_URL_REGEX) || [];
    for (const u of found) if (!urls.includes(u)) urls.push(u);
    return urls;
  }, [product]);

  useEffect(() => {
    setActiveImage(gallery[0] || null);
  }, [gallery]);

  const descriptionText = useMemo(() => {
    if (!product?.description) return "";
    return product.description.replace(IMAGE_URL_REGEX, "").replace(/\n{2,}/g, "\n").trim();
  }, [product]);

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      const { data } = await supabase.from("products").select("*").eq("id", id!).single();
      setProduct(data);
      if (data) setEditForm(data);
      const { count } = await supabase
        .from("product_accounts")
        .select("*", { count: "exact", head: true })
        .eq("product_id", id!)
        .eq("is_sold", true);
      setSoldCount(count || 0);
      setLoading(false);
    };
    if (id) fetchProduct();
  }, [id]);

  useEffect(() => {
    if (!user) return;
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin")
      .then(({ data }) => { if (data && data.length > 0) setIsAdmin(true); });
  }, [user]);

  const handleSaveEdit = async () => {
    setSaving(true);
    const { error } = await supabase.from("products").update({
      name: editForm.name,
      description: editForm.description,
      price: editForm.price,
      stock: editForm.stock,
      category: editForm.category,
      account_info: editForm.account_info,
      account_availability: editForm.account_availability ?? "ready",
    }).eq("id", product.id);
    setSaving(false);
    if (error) {
      toast({ title: t("Lỗi", "Error"), description: t("Không thể cập nhật sản phẩm.", "Could not update product."), variant: "destructive" });
    } else {
      setProduct({ ...product, ...editForm });
      setEditing(false);
      toast({ title: t("Đã cập nhật sản phẩm!", "Product updated!") });
    }
  };

  const handleBuy = async (quantity: number = 1, discountCode?: string) => {
    if (!user) {
      toast({ title: t("Vui lòng đăng nhập", "Please sign in"), variant: "destructive" });
      return;
    }
    setBuying(true);

    const { data, error } = await supabase.rpc("purchase_product_batch", {
      p_user_id: user.id,
      p_product_id: product.id,
      p_quantity: quantity,
      p_discount_code: discountCode || null,
    } as any);

    if (error) {
      setBuying(false);
      toast({ title: t("Lỗi", "Error"), description: error.message, variant: "destructive" });
      return;
    }

    const result = data as any;
    if (!result.success) {
      setBuying(false);
      toast({ title: result.error || t("Mua hàng thất bại", "Purchase failed"), variant: "destructive" });
      return;
    }

    if (isPreOrderAccount && result.order_id) {
      await supabase
        .from("orders")
        .update({ status: "pending", admin_note: ZALO_PENDING_MESSAGE } as any)
        .eq("id", result.order_id);
      setBuying(false);
      toast({
        title: t("Đơn đang chờ xử lý", "Order pending"),
        description: `${ZALO_PENDING_MESSAGE} (${t("Mã", "Code")}: ${result.order_code || result.order_id})`,
      });
      window.location.href = `/don-hang/${result.order_id}`;
      return;
    }

    setBuying(false);
    toast({ title: t("Mua hàng thành công!", "Purchase successful!"), description: `${t("Mã đơn", "Order ID")}: ${result.order_code}` });
    window.location.href = `/don-hang/${result.order_id}`;
  };

  const handleBoostBuy = async (username: string, password: string, note: string) => {
    if (!user) return;
    if (!username.trim() || !password.trim()) {
      toast({ title: t("Vui lòng nhập tài khoản và mật khẩu", "Please enter username and password"), variant: "destructive" });
      return;
    }
    setBuying(true);
    const { data, error } = await supabase.rpc("purchase_boost" as any, {
      p_user_id: user.id, p_product_id: product.id,
      p_username: username, p_password: password, p_note: note,
    });
    setBuying(false);
    if (error) { toast({ title: t("Lỗi", "Error"), description: error.message, variant: "destructive" }); return; }
    const r = data as any;
    if (!r?.success) { toast({ title: r?.error || t("Đặt thất bại", "Order failed"), variant: "destructive" }); return; }
    setShowBoost(false);
    toast({ title: t("Đã đặt dịch vụ cày thuê!", "Boosting order placed!"), description: `${t("Mã đơn", "Order ID")}: ${r.order_code}. Admin ${t("sẽ xử lý sớm.", "will process soon.")}` });
    navigate("/lich-su-cay-thue");
  };

  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar /><Header />
        <main className="container mx-auto px-4 py-16 text-center">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">{t("Không tìm thấy sản phẩm.", "Product not found.")}</p>
          <Link to="/" className="inline-block px-6 py-3 gradient-primary text-primary-foreground font-semibold rounded-lg text-sm">{t("Về trang chủ", "Back to Home")}</Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <TopBar /><Header />
      <main className="container mx-auto px-4 py-8 space-y-6">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" /> {t("Quay lại cửa hàng", "Back to store")}
        </Link>

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          <AccountSidebar />

          <div className="flex-1 min-w-0 w-full max-w-3xl">
            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-lg animate-slide-up">
              {isAdmin && !editing && (
                <div className="flex justify-end px-6 pt-4">
                  <button onClick={() => setEditing(true)} className="p-1.5 rounded-lg bg-muted hover:bg-border transition-colors" title={t("Chỉnh sửa", "Edit")}>
                    <Pencil className="w-4 h-4 text-foreground" />
                  </button>
                </div>
              )}

              <div className="p-6 space-y-5">
                {editing ? (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Tên sản phẩm", "Product name")}</label>
                      <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm focus:outline-none focus:border-primary transition-all" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Giá (VNĐ)", "Price (VND)")}</label>
                        <input type="number" value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: Number(e.target.value) })}
                          className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm focus:outline-none focus:border-primary transition-all" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Kho hàng", "Stock")}</label>
                        <input type="number" value={editForm.stock} onChange={(e) => setEditForm({ ...editForm, stock: Number(e.target.value) })}
                          className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm focus:outline-none focus:border-primary transition-all" />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Danh mục", "Category")}</label>
                      <select value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                        className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm focus:outline-none focus:border-primary transition-all">
                        {["Blox Fruits", "Random", "Robux", "Gamepass", "Khác"].map((c) => <option key={c} value={c}>{t(c)}</option>)}
                      </select>
                    </div>
                    {editForm.product_type !== "boost" && (
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Tình trạng kho tài khoản", "Account stock status")}</label>
                        <select
                          value={editForm.account_availability || "ready"}
                          onChange={(e) => setEditForm({ ...editForm, account_availability: e.target.value })}
                          className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm focus:outline-none focus:border-primary transition-all"
                        >
                          <option value="ready">{t("Tài khoản có sẵn", "Ready accounts")}</option>
                          <option value="pre_order">{t("Tài khoản chưa có sẵn", "Pre-order accounts")}</option>
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Mô tả", "Description")}</label>
                      <textarea value={editForm.description || ""} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                        onPaste={(e) => {
                          const text = e.clipboardData.getData("text");
                          if (text && IMAGE_URL_REGEX.test(text)) {
                            e.preventDefault();
                            const textarea = e.target as HTMLTextAreaElement;
                            const start = textarea.selectionStart;
                            const end = textarea.selectionEnd;
                            const current = editForm.description || "";
                            const newVal = current.substring(0, start) + text + current.substring(end);
                            setEditForm({ ...editForm, description: newVal });
                          }
                        }}
                        rows={3} className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm focus:outline-none focus:border-primary transition-all resize-none" />
                      <div className="flex items-center gap-2 mt-1">
                        <button
                          type="button"
                          onClick={() => {
                            const url = prompt(t("Nhập link ảnh (URL):", "Enter image URL:"));
                            if (url && url.trim()) {
                              const current = editForm.description || "";
                              setEditForm({ ...editForm, description: current + (current ? "\n" : "") + url.trim() });
                            }
                          }}
                          className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
                        >
                          <ImagePlus className="w-3 h-3" /> {t("Chèn link ảnh", "Insert image URL")}
                        </button>
                        <span className="text-xs text-muted-foreground">{t("Paste link ảnh trực tiếp vào mô tả", "Paste image URL directly into description")}</span>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Thông tin tài khoản (Tk:Mk)", "Account credentials (User:Pass)")}</label>
                      <textarea value={editForm.account_info || ""} onChange={(e) => setEditForm({ ...editForm, account_info: e.target.value })}
                        rows={3} placeholder="VD: username:password" className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground text-sm font-mono focus:outline-none focus:border-primary transition-all resize-none" />
                    </div>
                    <div className="flex gap-2">
                      <button onClick={handleSaveEdit} disabled={saving} className="flex items-center gap-2 px-5 py-2.5 gradient-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50">
                        <Save className="w-4 h-4" /> {saving ? t("Đang lưu...", "Saving...") : t("Lưu thay đổi", "Save changes")}
                      </button>
                      <button onClick={() => { setEditing(false); setEditForm(product); }} className="px-5 py-2.5 bg-muted text-muted-foreground rounded-lg text-sm font-semibold hover:bg-border transition-colors">
                        <X className="w-4 h-4 inline mr-1" /> {t("Huỷ", "Cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      <ProductImage src={activeImage} alt={product.name} />
                      {gallery.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
                          {gallery.map((url) => {
                            const active = url === activeImage;
                            return (
                              <button
                                key={url}
                                type="button"
                                onClick={() => setActiveImage(url)}
                                className={`relative shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden border-2 transition-all snap-start bg-muted ${active ? "border-primary shadow-[0_0_0_2px_hsl(var(--primary)/0.25)]" : "border-border hover:border-primary/60 opacity-80 hover:opacity-100"}`}
                              >
                                <img src={url} alt="thumb" loading="lazy" className="w-full h-full object-contain" />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-foreground leading-tight">{t(product.name)}</h1>

                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center px-3 py-1.5 rounded-md bg-fuchsia-600 text-white text-xs font-bold shadow-sm">
                        {t("Kho hàng:", "In stock:")} <span className="ml-1 font-extrabold">{product.product_type === "boost" ? "∞" : product.stock.toLocaleString("vi-VN")}</span>
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-md bg-teal-500 text-white text-xs font-bold shadow-sm">
                        {t("Đã bán:", "Sold:")} <span className="ml-1 font-extrabold">{soldCount}</span>
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-md bg-muted text-foreground text-xs font-bold border border-border">
                        {t(product.category)}
                      </span>
                      {product.product_type !== "boost" && product.stock > 0 && (
                        <span className={`inline-flex items-center px-3 py-1.5 rounded-md text-xs font-bold border ${isPreOrderAccount ? "bg-amber-500/15 text-amber-500 border-amber-500/30" : "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"}`}>
                          {isPreOrderAccount ? t("Đợi giao", "Pre-order") : t("Có sẵn", "Ready")}
                        </span>
                      )}
                      <span className={`inline-flex items-center px-3 py-1.5 rounded-md text-xs font-bold border ${product.product_type === "boost" ? "bg-accent/10 text-accent border-accent/30" : product.stock > 0 ? "bg-primary/10 text-primary border-primary/30" : "bg-destructive/10 text-destructive border-destructive/30"}`}>
                        {product.product_type === "boost" ? t("Nhận đơn cày thuê", "Boosting available") : product.stock > 0 ? t("Còn hàng", "In stock") : t("Hết hàng", "Out of stock")}
                      </span>
                    </div>

                    {isPreOrderAccount && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-foreground">
                        <b>{t("Tài khoản chưa có sẵn:", "Pre-order account:")}</b> {t(ZALO_PENDING_MESSAGE)}.
                      </div>
                    )}

                    {user ? (
                      <div className="text-2xl sm:text-3xl font-extrabold text-primary">{formatPrice(product.price)}</div>
                    ) : (
                      <Link to="/dang-nhap" className="inline-block text-base text-primary hover:underline italic">{t("Đăng nhập để xem giá", "Sign in to view price")}</Link>
                    )}

                    {descriptionText && (
                      <div className="pt-2">
                        <DescriptionWithImages text={descriptionText} />
                      </div>
                    )}

                    {product.created_at && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {t("Ngày đăng:", "Posted:")} {new Date(product.created_at).toLocaleString("vi-VN")}
                      </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      {user ? (
                        product.product_type === "boost" ? (
                          <button
                            onClick={() => setShowBoost(true)}
                            disabled={buying}
                            className="w-full py-3 gradient-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 shadow-md"
                          >
                            <ShoppingCart className="w-5 h-5" /> {t("ĐẶT CÀY THUÊ", "ORDER BOOSTING")}
                          </button>
                        ) : (
                          <button
                            onClick={() => setShowConfirm(true)}
                            disabled={buying || product.stock <= 0}
                            className="w-full py-3 gradient-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 shadow-md"
                          >
                            <ShoppingCart className="w-5 h-5" />
                            {product.stock <= 0 ? t("HẾT HÀNG", "SOLD OUT") : isPreOrderAccount ? t("ĐẶT TRƯỚC TÀI KHOẢN", "PRE-ORDER ACCOUNT") : t("MUA NGAY", "BUY NOW")}
                          </button>
                        )
                      ) : (
                        <Link to="/dang-nhap" className="w-full py-3 gradient-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 shadow-md">
                          <ShoppingCart className="w-5 h-5" /> {t("ĐĂNG NHẬP ĐỂ MUA", "SIGN IN TO BUY")}
                        </Link>
                      )}
                      <Link to="/" className="w-full py-3 bg-muted text-foreground rounded-xl text-sm font-bold hover:bg-border transition-colors flex items-center justify-center gap-2 border border-border">
                        <ArrowLeft className="w-5 h-5" /> {t("QUAY LẠI", "BACK")}
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />

      <PurchaseConfirmDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        productName={product.name}
        price={formatPrice(product.price)}
        numericPrice={product.price}
        stock={product.stock}
        onConfirm={(qty, code) => handleBuy(qty, code)}
        buying={buying}
      />

      <BoostPurchaseDialog
        open={showBoost}
        onOpenChange={setShowBoost}
        productName={product.name}
        price={formatPrice(product.price)}
        onConfirm={handleBoostBuy}
        buying={buying}
      />
    </div>
  );
};

export default ProductDetail;
