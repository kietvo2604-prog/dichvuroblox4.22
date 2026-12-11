import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import ProductSection from "@/components/ProductSection";
import Footer from "@/components/Footer";
import WelcomePopup from "@/components/WelcomePopup";
import GodFlashSale from "@/components/GodFlashSale";
import { supabase } from "@/integrations/supabase/client";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Loader2,
  Package,
  ShieldCheck,
  Sparkles,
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

const TELCOS = ["Viettel", "Vinaphone", "Mobifone", "VNMobi", "Zing"];

const Index = () => {
  const navigate = useNavigate();
  const { formatPrice, t } = useStorePrefs();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shopDescription, setShopDescription] = useState<string>("");
  const [bannerImage, setBannerImage] = useState<string>("");
  const [activeSlide, setActiveSlide] = useState<number>(0);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [recentPurchases, setRecentPurchases] = useState<RecentPurchase[]>([]);
  const [loading, setLoading] = useState(true);

  // State khung nạp thẻ nhanh nền trắng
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
          .select("key, value")
          .in("key", ["shop_description", "banner_url", "hero_banner"]),
        (supabase as any).rpc("get_recent_purchases"),
      ]);

      setProducts((productResult.data as Product[]) || []);
      setCategories((categoryResult.data as Category[]) || []);

      if (!settingResult.error && Array.isArray(settingResult.data)) {
        settingResult.data.forEach((row) => {
          if (row.key === "shop_description") {
            setShopDescription(extractSettingText(row.value));
          } else if ((row.key === "banner_url" || row.key === "hero_banner") && row.value) {
            const url = extractSettingText(row.value);
            if (url) setBannerImage(url);
          }
        });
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

  // Tự động chuyển slide banner mỗi 6 giây
  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % 2);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const productsByCategory = useMemo(() => {
    const grouped: Record<string, Product[]> = {};
    products.forEach((product) => {
      (grouped[product.category] ||= []).push(product);
    });
    return grouped;
  }, [products]);

  const categorySlugMap = useMemo(() => {
    const map: Record<string, string> = {};
    categories.forEach((c) => {
      map[c.name] = c.slug;
    });
    return map;
  }, [categories]);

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
        {/* Khối 1: Banner Slider trái (8 cột) + Khung Nạp Thẻ Cào & Chuyển Khoản nền trắng phải (4 cột) */}
        <section aria-label={t("Banner và nạp nhanh", "Hero banner and quick deposit")} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Cột trái: Khung Banner trắng có nút chuyển màu Cam -> Đỏ */}
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:col-span-8 flex flex-col justify-between min-h-[295px]">
            {bannerImage && activeSlide === 1 ? (
              <img
                src={bannerImage}
                alt="DichVuRoblox4 Banner"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="relative flex flex-1 flex-col justify-between p-6 sm:p-8">
                {/* Dải trang trí nhẹ góc trên */}
                <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-orange-500/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-rose-500/10 blur-3xl" />

                <div className="relative z-10 space-y-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="btn-orange-red inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
                      <Flame className="h-3.5 w-3.5" />
                      {activeSlide === 0
                        ? t("SHOP ACC & CÀY THUÊ UY TÍN SỐ 1", "#1 AUTOMATED ROBLOX STORE")
                        : t("ƯU ĐÃI NẠP TỰ ĐỘNG 24/7", "24/7 INSTANT TOP-UP BONUS")}
                    </span>
                    <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-bold text-muted-foreground">
                      {t("Giao tự động 3s", "3s Auto Delivery")}
                    </span>
                  </div>

                  <h1 className="text-2xl font-black uppercase tracking-tight text-foreground sm:text-4xl">
                    {activeSlide === 0 ? (
                      <>
                        DichVuRoblox4 <span className="text-orange-red">BLOX FRUITS</span>
                      </>
                    ) : (
                      <>
                        CÀY THUÊ <span className="text-orange-red">RACE V4 &amp; CDK</span>
                      </>
                    )}
                  </h1>

                  {/* Khung thông báo cửa hàng từ DB trên nền trắng */}
                  <div className="storefront-announcement rounded-xl border border-border bg-background/80 px-4 py-3">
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
                          href="https://discord.gg/DichVuRoblox4"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-orange-red underline underline-offset-2"
                        >
                          Discord DichVuRoblox4
                        </a>
                      </p>
                    )}
                  </div>
                </div>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-5">
                  <div className="flex flex-wrap items-center gap-2.5">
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

                  {/* Điều hướng slide */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveSlide((prev) => (prev === 0 ? 1 : 0))}
                      aria-label="Slide trước"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:border-red-400 hover:text-red-500"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSlide((prev) => (prev + 1) % 2)}
                      aria-label="Slide tiếp"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:border-red-400 hover:text-red-500"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Cột phải: Khung Nạp Thẻ Cào & Chuyển Khoản nền trắng chuẩn mẫu */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-4 flex flex-col justify-between space-y-3.5">
            <form onSubmit={handleQuickCardSubmit} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-wide text-foreground">
                  {t("NẠP THẺ CÀO", "TOP UP CARD")}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {t("Tự động 1-3 phút", "Auto 1-3 mins")}
                </span>
              </div>

              {/* 5 nút nhà mạng trên nền trắng */}
              <div className="grid grid-cols-5 gap-1">
                {TELCOS.map((item) => {
                  const active = telco === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setTelco(item)}
                      className={`rounded-md border py-1.5 text-[10px] font-extrabold transition ${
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
                className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground outline-none focus:border-red-500"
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
                  className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-red-500"
                />
                <input
                  type="text"
                  value={cardSerial}
                  onChange={(e) => setCardSerial(e.target.value)}
                  placeholder={t("Số seri", "Serial")}
                  className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-red-500"
                />
              </div>

              <button
                type="submit"
                className="btn-orange-red w-full rounded-lg py-2 text-xs font-extrabold uppercase tracking-wide"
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
                className="flex items-center justify-between rounded-lg border border-border bg-background/70 px-3 py-2 text-xs font-bold text-foreground transition hover:border-red-400"
              >
                <span className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-red-500" />
                  <span>{t("Ngân Hàng / QR Auto 24/7", "Bank / QR Auto 24/7")}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </div>
          </div>
        </section>

        {/* Khối 2: Dải Săn Sale Giảm Giá chuẩn GodRoblox */}
        <GodFlashSale
          products={products}
          categorySlugMap={categorySlugMap}
          onSelectCategory={(slug) => setSelectedCategory(slug)}
        />

        {/* Dải chạy chữ giao dịch gần đây trên nền trắng */}
        <div className="flex items-center gap-3 overflow-hidden rounded-xl border border-border bg-card px-3.5 py-2 shadow-2xs">
          <span className="btn-orange-red flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-black uppercase">
            <Sparkles className="h-3 w-3" />
            <span>{t("Giao dịch mới", "Live Orders")}</span>
          </span>
          <div className="flex-1 overflow-hidden whitespace-nowrap">
            <div className="animate-god-marquee gap-8 text-xs text-muted-foreground">
              {tickerItems.map((order, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  <strong className="font-extrabold text-foreground">{order.buyer}</strong>
                  <span>{t("vừa mua", "bought")}</span>
                  <strong className="font-bold text-foreground">{order.productName}</strong>
                  <span className="text-orange-red font-extrabold">({formatPrice(order.amount)})</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Khối 3: Thanh lọc danh mục nền trắng, nút đang chọn chuyển màu Cam -> Đỏ */}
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

        {/* Danh sách các mục sản phẩm */}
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
