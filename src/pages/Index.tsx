import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import ProductSection from "@/components/ProductSection";
import Footer from "@/components/Footer";
import WelcomePopup from "@/components/WelcomePopup";
import { supabase } from "@/integrations/supabase/client";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import {
  Building2,
  ChevronRight,
  Flame,
  Loader2,
  Package,
  ShieldCheck,
  Zap,
} from "lucide-react";

type Category = { id: string; name: string; slug: string; image_url: string | null; sort_order: number };
type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string | null;
  category: string;
  image_url: string | null;
  product_type?: string;
  account_availability?: string | null;
};

type RecentPurchase = {
  buyer: string;
  productName: string;
  amount: number;
};

const extractSettingText = (raw: unknown): string => {
  if (raw == null) return "";
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "string") return parsed.trim();
      if (parsed && typeof parsed === "object") {
        const obj = parsed as Record<string, unknown>;
        const candidate = obj.value ?? obj.text ?? obj.description ?? obj.content;
        if (typeof candidate === "string") return candidate.trim();
      }
    } catch {
      return trimmed;
    }
    return trimmed;
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const candidate = obj.value ?? obj.text ?? obj.description ?? obj.content;
    if (typeof candidate === "string") return candidate.trim();
  }
  return String(raw).trim();
};

const sanitizeHtml = (html: string): string => {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
};

const hasHtmlTags = (text: string): boolean => /<[a-z][\s\S]*>/i.test(text);

const renderFormattedLine = (line: string, t: (vi: string, en?: string) => string) => {
  const tokenRegex = /(\[[^\]]+\]\([^\s)]+\)|https?:\/\/[^\s]+)/g;
  const parts = line.split(tokenRegex);

  return parts.map((part, idx) => {
    const mdMatch = part.match(/^\[([^\]]+)\]\(([^\s)]+)\)$/);
    if (mdMatch) {
      const label = mdMatch[1];
      const href = mdMatch[2];
      const isExternal = /^https?:\/\//.test(href);
      return isExternal ? (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-orange-red font-extrabold underline underline-offset-2"
        >
          {t(label)}
        </a>
      ) : (
        <a key={idx} href={href} className="text-orange-red font-extrabold underline underline-offset-2">
          {t(label)}
        </a>
      );
    }

    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-orange-red font-extrabold underline underline-offset-2"
        >
          {part}
        </a>
      );
    }

    return <Fragment key={idx}>{t(part)}</Fragment>;
  });
};

const maskUsername = (raw?: string): string => {
  const clean = (raw || "").trim();
  if (!clean) return "Khach***";
  const base = clean.includes("@") ? clean.split("@")[0] : clean;
  if (base.length <= 3) return `${base}***`;
  return `${base.slice(0, 4)}***`;
};

const TELCOS = ["Viettel", "Vinaphone", "Mobifone", "Zing"];

const Index = () => {
  const navigate = useNavigate();
  const { formatPrice, t } = useStorePrefs();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shopDescription, setShopDescription] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [recentPurchases, setRecentPurchases] = useState<RecentPurchase[]>([]);
  const [loading, setLoading] = useState(true);

  // State khung nạp thẻ nhanh trên nền trắng
  const [telco, setTelco] = useState("Viettel");
  const [cardAmount, setCardAmount] = useState("");
  const [cardCode, setCardCode] = useState("");
  const [cardSerial, setCardSerial] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      const [productResult, categoryResult, settingResult, recentResult] = await Promise.all([
        supabase.from("products").select("*").eq("status", "active").order("price"),
        supabase
          .from("categories")
          .select("id, name, slug, image_url, sort_order")
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true }),
        supabase
          .from("shop_settings")
          .select("value")
          .eq("key", "shop_description")
          .maybeSingle(),
        (supabase as any).rpc("get_recent_purchases"),
      ]);

      setProducts((productResult.data as Product[]) || []);
      setCategories((categoryResult.data as Category[]) || []);

      if (!settingResult.error && settingResult.data) {
        setShopDescription(extractSettingText(settingResult.data.value));
      }

      if (!recentResult?.error && Array.isArray(recentResult.data)) {
        const mappedRecent: RecentPurchase[] = recentResult.data
          .slice(0, 12)
          .map((row: Record<string, unknown>) => ({
            buyer: maskUsername(String(row.display_name ?? row.username ?? "")),
            productName: String(row.product_name ?? row.title ?? "Tài khoản Blox Fruits"),
            amount: Number(row.price ?? row.amount ?? 0),
          }));
        setRecentPurchases(mappedRecent);
      }

      setLoading(false);
    };
    fetchData();
  }, []);

  const productsByCategory = useMemo(() => {
    const grouped: Record<string, Product[]> = {};
    products.forEach((product) => {
      (grouped[product.category] ||= []).push(product);
    });
    return grouped;
  }, [products]);

  const isHtmlDescription = useMemo(() => hasHtmlTags(shopDescription), [shopDescription]);

  const descriptionLines = useMemo(
    () =>
      !isHtmlDescription && shopDescription
        ? shopDescription
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
        : [],
    [shopDescription, isHtmlDescription]
  );

  const tickerItems = useMemo(() => {
    const fallback: RecentPurchase[] = [
      { buyer: "Minh***", productName: "Acc Godhuman + CDK + SGT", amount: 50000 },
      { buyer: "Kiet***", productName: "Cày Race V4 Full Gear", amount: 40000 },
      { buyer: "Hoang***", productName: "Acc Level Max 2800", amount: 25000 },
    ];
    const source = recentPurchases.length > 0 ? recentPurchases : fallback;
    return [...source, ...source];
  }, [recentPurchases]);

  const handleQuickCardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (telco) params.set("telco", telco);
    if (cardAmount) params.set("amount", cardAmount);
    if (cardCode) params.set("code", cardCode);
    if (cardSerial) params.set("serial", cardSerial);
    navigate(`/nap-tien${params.toString() ? `?${params.toString()}` : ""}`);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <WelcomePopup />
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6">
        {/* Khối đầu trang: Nền trắng sạch sẽ, chỉ nút & tiêu đề nổi chuyển màu Cam -> Đỏ */}
        <section aria-label={t("Banner và nạp nhanh", "Hero banner and quick deposit")} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Cột trái (8 cột): Khung trắng chứa thông tin shop + nút chuyển màu Cam -> Đỏ */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8 lg:col-span-8 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="btn-orange-red inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
                    <Flame className="h-3.5 w-3.5" />
                    {t("Shop Acc & Cày Thuê Uy Tín Số 1", "#1 Automated Roblox Store")}
                  </span>
                  <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-bold text-muted-foreground">
                    {t("Giao tự động 24/7", "24/7 Auto Delivery")}
                  </span>
                </div>

                <h1 className="text-2xl font-black uppercase tracking-tight text-foreground sm:text-4xl">
                  SHOPKIETZ <span className="text-orange-red">BLOX FRUITS</span>
                </h1>

                {/* Thông báo cửa hàng từ DB trên nền trắng */}
                <div className="storefront-announcement rounded-lg border border-border bg-background/70 px-4 py-3">
                  {isHtmlDescription ? (
                    <div
                      className="text-xs font-bold uppercase leading-relaxed text-foreground sm:text-sm"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(shopDescription) }}
                    />
                  ) : descriptionLines.length > 0 ? (
                    <div className="space-y-1 text-xs font-bold uppercase leading-relaxed text-foreground sm:text-sm">
                      {descriptionLines.map((line, idx) => (
                        <p key={idx}>{renderFormattedLine(line, t)}</p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs font-bold uppercase leading-relaxed text-foreground sm:text-sm">
                      {t("Đọc", "Read")}{" "}
                      <a href="/quy-dinh-nap-the" className="text-orange-red underline underline-offset-2">
                        {t("chính sách", "policies")}
                      </a>{" "}
                      {t("trước khi mua hàng.", "before purchasing.")}
                      <br />
                      {t("Hỗ trợ khách hàng:", "Customer support:")}{" "}
                      <a
                        href="https://discord.gg/shopkietz"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-orange-red underline underline-offset-2"
                      >
                        Discord ShopKietZ
                      </a>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-5">
                <Link
                  to="/nap-tien"
                  className="btn-orange-red inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-extrabold uppercase sm:text-sm"
                >
                  <Zap className="h-4 w-4" />
                  <span>{t("Nạp tiền ngay", "Top Up Now")}</span>
                </Link>
                <Link
                  to="/robux-auto"
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-xs font-extrabold uppercase text-foreground transition hover:border-red-400 hover:text-red-600 sm:text-sm"
                >
                  <ShieldCheck className="h-4 w-4 text-red-500" />
                  <span>{t("Mua Robux tự động", "Auto Robux")}</span>
                </Link>
              </div>
            </div>

            {/* Cột phải (4 cột): Khung Nạp Thẻ Cào & Chuyển Khoản nền trắng chuẩn mẫu */}
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm lg:col-span-4 flex flex-col justify-between space-y-4">
              <form onSubmit={handleQuickCardSubmit} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-black uppercase tracking-wide text-foreground">
                    {t("NẠP THẺ CÀO", "TOP UP CARD")}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {t("Tự động 1-3 phút", "Auto 1-3 mins")}
                  </span>
                </div>

                {/* Chọn nhà mạng */}
                <div className="grid grid-cols-4 gap-1.5">
                  {TELCOS.map((item) => {
                    const active = telco === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setTelco(item)}
                        className={`rounded-md border py-1.5 text-[11px] font-bold transition ${
                          active
                            ? "border-red-500 bg-red-50 text-red-600"
                            : "border-border bg-card text-muted-foreground hover:border-slate-300 hover:text-foreground"
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>

                {/* Chọn mệnh giá */}
                <select
                  value={cardAmount}
                  onChange={(e) => setCardAmount(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-red-500"
                >
                  <option value="">{t("Chọn mệnh giá (sai mất thẻ)", "Select card value")}</option>
                  <option value="10000">10.000đ</option>
                  <option value="20000">20.000đ</option>
                  <option value="50000">50.000đ</option>
                  <option value="100000">100.000đ</option>
                  <option value="200000">200.000đ</option>
                  <option value="500000">500.000đ</option>
                </select>

                {/* Ô Mã thẻ & Số seri */}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={cardCode}
                    onChange={(e) => setCardCode(e.target.value)}
                    placeholder={t("Mã thẻ", "Card code")}
                    className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-red-500"
                  />
                  <input
                    type="text"
                    value={cardSerial}
                    onChange={(e) => setCardSerial(e.target.value)}
                    placeholder={t("Số seri", "Serial")}
                    className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-red-500"
                  />
                </div>

                <button
                  type="submit"
                  className="btn-orange-red w-full rounded-md py-2 text-xs font-extrabold uppercase tracking-wide"
                >
                  {t("Nạp thẻ ngay", "Submit Card")}
                </button>
              </form>

              {/* Mục Chuyển khoản bên dưới */}
              <div className="border-t border-border pt-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-black uppercase text-foreground">
                    {t("CHUYỂN KHOẢN", "BANK TRANSFER")}
                  </span>
                  <span className="text-muted-foreground">
                    {t("Cộng tiền tự động", "Auto credit")}
                  </span>
                </div>
                <Link
                  to="/nap-tien"
                  className="flex items-center justify-between rounded-lg border border-border bg-background/60 px-3 py-2 text-xs font-bold text-foreground transition hover:border-red-400"
                >
                  <span className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-red-500" />
                    <span>{t("Ngân Hàng / QR Auto 24/7", "Bank / QR Auto 24/7")}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              </div>
            </div>
          </div>

          {/* Thanh banner chạy chữ chuyển màu Cam -> Đỏ */}
          <div className="btn-orange-red flex items-center gap-3 overflow-hidden rounded-xl px-4 py-2.5">
            <span className="flex shrink-0 items-center gap-1.5 rounded-md bg-white/20 px-2.5 py-1 text-[11px] font-black uppercase text-white">
              <Flame className="h-3.5 w-3.5" />
              <span>{t("Giao dịch mới", "Live Orders")}</span>
            </span>
            <div className="flex-1 overflow-hidden whitespace-nowrap">
              <div className="animate-god-marquee gap-8 text-xs font-semibold text-white">
                {tickerItems.map((order, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1.5">
                    <strong className="font-extrabold underline decoration-white/60">{order.buyer}</strong>
                    <span>{t("vừa mua", "bought")}</span>
                    <strong className="font-extrabold">{order.productName}</strong>
                    <span className="rounded bg-white/20 px-1.5 py-0.5 font-extrabold">
                      {formatPrice(order.amount)}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Thanh lọc danh mục: Nền trắng, nút đang chọn chuyển màu Cam -> Đỏ */}
        <nav aria-label={t("Lọc theo danh mục", "Filter by category")} className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${
              selectedCategory === "all"
                ? "btn-orange-red border-transparent"
                : "border-border bg-card text-foreground hover:border-red-400 hover:text-red-600"
            }`}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>{t("Tất cả", "All")}</span>
          </button>

          {categories.map((category) => {
            const isSelected = selectedCategory === category.slug;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(category.slug)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${
                  isSelected
                    ? "btn-orange-red border-transparent"
                    : "border-border bg-card text-foreground hover:border-red-400 hover:text-red-600"
                }`}
              >
                {category.image_url ? (
                  <img src={category.image_url} alt="" className="h-5 w-5 shrink-0 object-contain" />
                ) : (
                  <Package className="h-4 w-4 shrink-0" />
                )}
                <span>{t(category.name)}</span>
              </button>
            );
          })}
        </nav>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-red-500" />
          </div>
        ) : categories.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">
            {t("Chưa có danh mục nào.", "No categories available.")}
          </p>
        ) : (
          <div className="space-y-6">
            {categories
              .filter((category) => selectedCategory === "all" || category.slug === selectedCategory)
              .map((category) => {
                const categoryProducts = productsByCategory[category.name] || [];
                return (
                  <section key={category.id} id={`category-${category.slug}`}>
                    <ProductSection
                      title={t(category.name)}
                      imageUrl={category.image_url || undefined}
                      products={categoryProducts.map((product) => ({
                        id: product.id,
                        name: product.name,
                        price: formatPrice(product.price),
                        numericPrice: product.price,
                        stock: product.stock,
                        description: product.description || "",
                        product_type: product.product_type,
                        account_availability: product.account_availability,
                      }))}
                    />
                  </section>
                );
              })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Index;
