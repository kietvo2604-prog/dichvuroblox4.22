import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Save,
  Loader2,
  FileText,
  Image as ImageIcon,
  Bold,
  Italic,
  Type,
  Palette,
  LayoutTemplate,
  Bell,
  Eye,
  X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ImagePasteUpload from "@/components/ImagePasteUpload";

const AdminShopSettings = () => {
  const { toast } = useToast();

  // 1. Giao diện & Thương hiệu
  const [shopTheme, setShopTheme] = useState<"light" | "dark" | "system">("light");
  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");

  // 2. Tiêu đề & Mô tả Shop
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // 3. Popup thông báo trang chủ
  const [popupEnabled, setPopupEnabled] = useState(false);
  const [popupTitle, setPopupTitle] = useState("Thông báo");
  const [popupContent, setPopupContent] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase
      .from("shop_settings")
      .select("*")
      .then(({ data }) => {
        const map: Record<string, string> = {};
        (data || []).forEach((s) => {
          map[s.key] = s.value ?? "";
        });

        setTitle(map["shop_title"] || "");
        setLogoUrl(map["shop_logo_url"] || map["shop_logo"] || "");
        setBannerUrl(map["hero_banner"] || map["banner_url"] || "");

        if (map["shop_description"]) {
          setDescription(map["shop_description"]);
        } else {
          const lines = [
            map["shop_subtitle_1"],
            map["shop_subtitle_2"],
            map["shop_subtitle_3"],
          ].filter(Boolean);
          setDescription(lines.join("\n"));
        }

        setPopupEnabled(map["welcome_popup_enabled"] === "true");
        setPopupTitle(map["welcome_popup_title"] || "Thông báo");
        setPopupContent(map["welcome_popup_content"] || "");
        setShopTheme(
          map["shop_theme"] === "dark" || map["shop_theme"] === "system"
            ? map["shop_theme"]
            : "light"
        );
        setLoading(false);
      });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const now = new Date().toISOString();
    const results = await Promise.all([
      supabase.from("shop_settings").upsert({ key: "shop_title", value: title, updated_at: now }, { onConflict: "key" }),
      supabase.from("shop_settings").upsert({ key: "shop_description", value: description, updated_at: now }, { onConflict: "key" }),
      supabase.from("shop_settings").upsert({ key: "shop_logo_url", value: logoUrl, updated_at: now }, { onConflict: "key" }),
      supabase.from("shop_settings").upsert({ key: "shop_logo", value: logoUrl, updated_at: now }, { onConflict: "key" }),
      supabase.from("shop_settings").upsert({ key: "hero_banner", value: bannerUrl, updated_at: now }, { onConflict: "key" }),
      supabase.from("shop_settings").upsert({ key: "welcome_popup_enabled", value: popupEnabled ? "true" : "false", updated_at: now }, { onConflict: "key" }),
      supabase.from("shop_settings").upsert({ key: "welcome_popup_title", value: popupTitle, updated_at: now }, { onConflict: "key" }),
      supabase.from("shop_settings").upsert({ key: "welcome_popup_content", value: popupContent, updated_at: now }, { onConflict: "key" }),
      supabase.from("shop_settings").upsert({ key: "welcome_popup_version", value: String(Date.now()), updated_at: now }, { onConflict: "key" }),
      supabase.from("shop_settings").upsert({ key: "shop_theme", value: shopTheme, updated_at: now }, { onConflict: "key" }),
    ]);

    const saveError = results.find(({ error }) => error)?.error;
    setSaving(false);

    if (saveError) {
      toast({
        title: "Không thể lưu cài đặt shop",
        description: saveError.message,
        variant: "destructive",
      });
      return;
    }

    window.dispatchEvent(new CustomEvent("shop-theme-change", { detail: shopTheme }));
    toast({ title: "Đã lưu cài đặt shop!" });
  };

  const wrap = (before: string, after: string) => {
    const ta = document.getElementById("shop-desc-ta") as HTMLTextAreaElement | null;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const sel = description.slice(start, end) || "text";
    const nextVal = description.slice(0, start) + before + sel + after + description.slice(end);
    setDescription(nextVal);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + before.length, start + before.length + sel.length);
    }, 0);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Đầu trang */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary flex items-center gap-2">
            <FileText className="w-6 h-6" /> CẤU HÌNH SHOP
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Quản lý giao diện, logo, ảnh bìa, mô tả và thông báo chào mừng
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 gradient-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? "Đang lưu..." : "Lưu thay đổi"}</span>
        </button>
      </div>

      {/* Khối 1: Giao diện, Logo & Ảnh bìa */}
      <section className="bg-card border border-border rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Palette className="w-4 h-4 text-primary" /> Giao diện & Hình ảnh thương hiệu
            </h2>
            <p className="text-xs text-muted-foreground">
              Chọn giao diện mặc định và cập nhật logo hoặc ảnh bìa banner trang chủ
            </p>
          </div>

          <div className="w-full sm:w-56">
            <label htmlFor="shop-theme" className="sr-only">
              Giao diện sáng / tối
            </label>
            <select
              id="shop-theme"
              value={shopTheme}
              onChange={(event) =>
                setShopTheme(event.target.value as "light" | "dark" | "system")
              }
              className="w-full bg-muted border border-border rounded-lg py-2 px-3 text-foreground focus:outline-none focus:border-primary text-xs sm:text-sm font-medium"
            >
              <option value="light">Giao diện: Sáng</option>
              <option value="dark">Giao diện: Tối</option>
              <option value="system">Giao diện: Theo thiết bị</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Logo */}
          <div className="rounded-xl border border-border/80 bg-muted/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-primary" /> Logo Shop
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl("")}
                  className="inline-flex items-center gap-1 text-xs text-destructive hover:underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Xóa
                </button>
              )}
            </div>
            <ImagePasteUpload
              value={logoUrl}
              onChange={setLogoUrl}
              placeholder="Dán ảnh logo (Ctrl+V) hoặc nhập link..."
              label=""
            />
            <p className="text-xs text-muted-foreground">
              Hiển thị ở góc trên cùng của Header (lưu đồng bộ <code className="text-foreground">shop_logo_url</code> & <code className="text-foreground">shop_logo</code>).
            </p>
            {logoUrl && (
              <div className="pt-1 flex items-center gap-3">
                <span className="text-xs text-muted-foreground">Xem trước:</span>
                <img
                  src={logoUrl}
                  alt="Xem trước logo"
                  className="h-11 w-auto max-w-[180px] rounded-lg object-contain border border-border bg-background p-1"
                />
              </div>
            )}
          </div>

          {/* Ảnh bìa */}
          <div className="rounded-xl border border-border/80 bg-muted/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <LayoutTemplate className="w-4 h-4 text-primary" /> Ảnh bìa Shop (Banner)
              </label>
              {bannerUrl && (
                <button
                  type="button"
                  onClick={() => setBannerUrl("")}
                  className="inline-flex items-center gap-1 text-xs text-destructive hover:underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Xóa ảnh bìa
                </button>
              )}
            </div>
            <ImagePasteUpload
              value={bannerUrl}
              onChange={setBannerUrl}
              placeholder="Dán ảnh bìa (Ctrl+V) hoặc nhập link ảnh banner..."
              label=""
            />
            <p className="text-xs text-muted-foreground">
              Hiển thị ở banner chính trang chủ (lưu key <code className="text-foreground">hero_banner</code>).
            </p>
            {bannerUrl && (
              <div className="pt-1">
                <img
                  src={bannerUrl}
                  alt="Xem trước ảnh bìa"
                  className="w-full h-36 rounded-lg object-cover border border-border bg-background"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Khối 2: Tiêu đề & Mô tả Shop */}
      <section className="bg-card border border-border rounded-xl p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Thông tin & Mô tả Shop
          </h2>
          <p className="text-xs text-muted-foreground">
            Hỗ trợ thẻ HTML cơ bản hoặc dùng nhanh thanh định dạng bên dưới
          </p>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">
            Tiêu đề shop
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nhập tiêu đề shop..."
            className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground block">
            Mô tả shop
          </label>
          <div className="flex flex-wrap items-center gap-1.5 p-2 bg-muted border border-border rounded-lg">
            <button
              type="button"
              onClick={() => wrap("<b>", "</b>")}
              className="p-1.5 rounded hover:bg-card border border-border text-foreground cursor-pointer"
              title="In đậm"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => wrap("<i>", "</i>")}
              className="p-1.5 rounded hover:bg-card border border-border text-foreground cursor-pointer"
              title="In nghiêng"
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => wrap('<span style="font-size:20px">', "</span>")}
              className="px-2 py-1 rounded hover:bg-card border border-border text-foreground text-xs flex items-center gap-1 cursor-pointer"
            >
              <Type className="w-3 h-3" /> Lớn
            </button>
            <button
              type="button"
              onClick={() => wrap('<span style="font-size:14px">', "</span>")}
              className="px-2 py-1 rounded hover:bg-card border border-border text-foreground text-xs cursor-pointer"
            >
              Nhỏ
            </button>
            <label className="px-2 py-1 rounded hover:bg-card border border-border text-foreground text-xs flex items-center gap-1 cursor-pointer">
              <Palette className="w-3 h-3" /> Màu
              <input
                type="color"
                onChange={(e) =>
                  wrap(`<span style="color:${e.target.value}">`, "</span>")
                }
                className="w-4 h-4 border-0 p-0 cursor-pointer"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                wrap('<span style="color:#eab308;font-weight:700">', "</span>")
              }
              className="px-2 py-1 rounded hover:bg-card border border-border text-yellow-500 text-xs font-bold cursor-pointer"
            >
              Vàng nhấn
            </button>
            <button
              type="button"
              onClick={() =>
                wrap(
                  '<span style="color:hsl(var(--primary));font-weight:700">',
                  "</span>"
                )
              }
              className="px-2 py-1 rounded hover:bg-card border border-border text-primary text-xs font-bold cursor-pointer"
            >
              Xanh
            </button>
          </div>

          <textarea
            id="shop-desc-ta"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            placeholder={"🔥 Giao dịch tự động 24/7\n🛡️ Bảo mật tuyệt đối\n💎 Giá cả hợp lý"}
            className="w-full bg-muted border border-border rounded-lg py-3 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm leading-relaxed resize-y font-mono"
          />
        </div>

        <div className="bg-muted/60 border border-border rounded-xl p-4">
          <p className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" /> Xem trước mô tả
          </p>
          <p className="text-base font-bold text-foreground">{title || "Chưa có tiêu đề"}</p>
          <div
            className="mt-1.5 space-y-1 text-sm text-muted-foreground"
            dangerouslySetInnerHTML={{
              __html: description.replace(/\n/g, "<br/>"),
            }}
          />
        </div>
      </section>

      {/* Khối 3: Thông báo Popup trang chủ */}
      <section className="bg-card border border-border rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h2 className="text-base font-bold text-primary flex items-center gap-2">
            <Bell className="w-4 h-4" /> Thông báo Popup trang chủ
          </h2>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={popupEnabled}
              onChange={(e) => setPopupEnabled(e.target.checked)}
              className="w-4 h-4 rounded accent-primary"
            />
            <span>Bật hiển thị popup</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="text-sm font-medium text-foreground mb-1 block">
              Tiêu đề popup
            </label>
            <input
              value={popupTitle}
              onChange={(e) => setPopupTitle(e.target.value)}
              className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-sm font-medium text-foreground mb-1 block">
              Nội dung popup (hỗ trợ HTML, xuống dòng tự động)
            </label>
            <textarea
              value={popupContent}
              onChange={(e) => setPopupContent(e.target.value)}
              rows={5}
              placeholder={"Chào mừng bạn đến với shop!\n\nHỗ trợ 24/7 qua Discord / Zalo / Messenger."}
              className="w-full bg-muted border border-border rounded-lg py-3 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm leading-relaxed resize-y font-mono"
            />
          </div>
        </div>

        {popupContent && (
          <div className="bg-muted/60 border border-border rounded-xl p-4">
            <p className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" /> Xem trước popup
            </p>
            <p className="text-sm font-bold text-foreground mb-1.5">
              🔔 {popupTitle}
            </p>
            <div
              className="text-sm text-foreground"
              dangerouslySetInnerHTML={{
                __html: popupContent.replace(/\n/g, "<br/>"),
              }}
            />
          </div>
        )}
      </section>

      {/* Khối 4: Nút lưu dưới cùng */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2.5 gradient-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? "Đang lưu..." : "Lưu thay đổi"}</span>
        </button>
      </div>
    </div>
  );
};

export default AdminShopSettings;
