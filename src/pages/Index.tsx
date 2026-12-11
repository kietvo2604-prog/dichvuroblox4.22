import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import ProductSection from "@/components/ProductSection";
import Footer from "@/components/Footer";
import WelcomePopup from "@/components/WelcomePopup";
import { supabase } from "@/integrations/supabase/client";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import {
  CreditCard,
  Crown,
  Flame,
  Loader2,
  Megaphone,
  Package,
  ShieldCheck,
  Volume2,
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

type TopDepositor = {
  id: string;
  name: string;
  amount: number;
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
          className="text-primary underline underline-offset-2 hover:brightness-110"
        >
          {t(label)}
        </a>
      ) : (
        <a key={idx} href={href} className="text-primary underline underline-offset-2 hover:brightness-110">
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
          className="text-primary underline underline-offset-2 hover:brightness-110"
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

const Index = () => {
  const { formatPrice, t } = useStorePrefs();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shopDescription, setShopDescription] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [heroTab, setHeroTab] = useState<"top" | "quick">("top");
  const [topDepositors, setTopDepositors] = useState<TopDepositor[]>([]);
  const [recentPurchases, setRecentPurchases] = useState<RecentPurchase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const [productResult, categoryResult, settingResult, topResult, recentResult] = await Promise.all([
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
        (supabase as any).rpc("get_topup_leaderboard"),
        (supabase as any).rpc("get_recent_purchases"),
      ]);

      setProducts((productResult.data as Product[]) || []);
      setCategories((categoryResult.data as Category[]) || []);

      if (!settingResult.error && settingResult.data) {
        setShopDescription(extractSettingText(settingResult.data.value));
      }

      if (!topResult?.error && Array.isArray(topResult.data)) {
        const mappedTop: TopDepositor[] = topResult.data.slice(0, 5).map((row: Record<string, unknown>, idx: number) => ({
          id: String(row.user_id ?? idx),
          name: maskUsername(String(row.display_name ?? row.username ?? "")),
          amount: Number(row.total_amount ?? row.total_topup ?? row.amount ?? 0),
        }));
        setTopDepositors(mappedTop);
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

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <WelcomePopup />
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6">
        {/* Khối Hero 2 cột phong cách GodRoblox */}
        <section aria-label={t("Banner và bảng xếp hạng", "Hero banner and leaderboard")} className="space-y-3">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Cột trái (65%): Banner chính + Thông báo cửa hàng */}
            <div className="god-card relative overflow-hidden rounded-xl border border-primary/30 p-5 sm:p-7 lg:col-span-8 flex flex-col justify-between">
              <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/15 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-accent/10 blur-3xl" />

              <div className="relative z-10 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-primary">
                    <Flame className="h-3.5 w-3.5" />
                    {t("Hệ thống bán Acc & Cày Thuê Tự Động 24/7", "24/7 Automated Account & Boosting Store")}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/15 px-2.5 py-1 text-[11px] font-bold uppercase text-accent">
                    {t("Giao tự động 3s", "3s Instant Delivery")}
                  </span>
                </div>

                <h1 className="text-2xl font-black uppercase tracking-tight text-foreground sm:text-4xl">
                  SHOPKIETZ <span className="text-primary neon-text">BLOX FRUITS</span>
                </h1>

                {/* Giữ nguyên nội dung thông báo cửa hàng từ shop_settings */}
                <div className="storefront-announcement rounded-lg border border-border bg-background/80 px-4 py-3 backdrop-blur-sm">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-primary">
                    <Megaphone className="h-3.5 w-3.5 shrink-0" />
                    <span>{t("Thông báo từ Admin", "Store Announcement")}</span>
                  </div>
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
                      <a href="/quy-dinh-nap-the" className="text-primary underline underline-offset-2">
                        {t("chính sách", "policies")}
                      </a>{" "}
                      {t("trước khi mua hàng.", "before purchasing.")}{" "}
                      <span className="mx-1 text-muted-foreground">•</span>{" "}
                      {t("Hỗ trợ:", "Support:")}{" "}
                      <a
                        href="https://discord.gg/shopkietz"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline underline-offset-2"
                      >
                        Discord ShopKietZ
                      </a>
                    </p>
                  )}
                </div>
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-3 pt-4">
                <Link
                  to="/nap-tien"
                  className="galaxy-button inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-black uppercase sm:text-sm transition"
                >
                  <Zap className="h-4 w-4" />
                  <span>{t("Nạp tiền ngay", "Top Up Now")}</span>
                </Link>
                <Link
                  to="/robux-auto"
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary/15 px-4 py-2.5 text-xs font-extrabold uppercase text-foreground hover:border-primary hover:text-primary sm:text-sm transition"
                >
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span>{t("Mua Robux tự động", "Auto Robux")}</span>
                </Link>
              </div>
            </div>

            {/* Cột phải (35%): Tab Top Nạp Tháng & Nạp Nhanh */}
            <div className="god-card rounded-xl p-4 lg:col-span-4 flex flex-col justify-between">
              <div>
                <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-background p-1">
                  <button
                    type="button"
                    onClick={() => setHeroTab("top")}
                    className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-extrabold uppercase transition ${
                      heroTab === "top"
                        ? "bg-primary text-primary-foreground shadow"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span>{t("Top Nạp Tháng", "Top Depositors")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroTab("quick")}
                    className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-extrabold uppercase transition ${
                      heroTab === "quick"
                        ? "bg-primary text-primary-foreground shadow"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>{t("Nạp Nhanh", "Quick Top-up")}</span>
                  </button>
                </div>

                {heroTab === "top" ? (
                  <div className="space-y-2">
                    {topDepositors.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border bg-background/60 py-8 text-center text-xs text-muted-foreground">
                        {t("Chưa có dữ liệu đua top tháng này", "No top-up leaderboard data yet")}
                      </div>
                    ) : (
                      topDepositors.map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded-lg border border-border bg-background/85 px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-black ${
                                idx === 0
                                  ? "bg-primary text-primary-foreground"
                                  : idx === 1
                                  ? "bg-slate-300 text-slate-950"
                                  : idx === 2
                                  ? "bg-amber-700 text-white"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span className="truncate text-xs font-bold text-foreground">{item.name}</span>
                          </div>
                          <span className="shrink-0 rounded border border-primary/30 bg-primary/15 px-2 py-0.5 text-xs font-extrabold text-primary">
                            {formatPrice(item.amount)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="rounded-lg border border-primary/30 bg-primary/10 p-3 text-xs leading-relaxed text-foreground">
                      <p className="font-bold text-primary mb-1">
                        {t("Ưu đãi nạp tự động 24/7:", "24/7 Auto Deposit Bonus:")}
                      </p>
                      <p className="text-muted-foreground">
                        {t(
                          "Chuyển khoản Ngân hàng / Ví điện tử cộng tiền tự động sau 5–10 giây (tỷ lệ 100%). Thẻ cào tự động duyệt 24/7.",
                          "Bank / e-wallet transfers credit automatically within 5–10 seconds (100% rate)."
                        )}
                      </p>
                    </div>
                    <Link
                      to="/nap-tien"
                      className="galaxy-button block w-full rounded-lg py-2.5 text-center text-xs font-black uppercase transition"
                    >
                      {t("Nạp ATM / Thẻ cào ngay", "Go to Deposit Page")}
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Thanh chạy chữ giao dịch gần đây */}
          <div className="flex items-center gap-3 overflow-hidden rounded-lg border border-border bg-card px-3 py-2">
            <span className="flex shrink-0 items-center gap-1.5 rounded border border-accent/40 bg-accent/15 px-2.5 py-1 text-[11px] font-extrabold uppercase text-accent">
              <Volume2 className="h-3.5 w-3.5 animate-pulse" />
              <span>{t("Giao dịch mới", "Live Orders")}</span>
            </span>
            <div className="flex-1 overflow-hidden whitespace-nowrap">
              <div className="animate-god-marquee gap-8 text-xs text-muted-foreground">
                {tickerItems.map((order, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1.5">
                    <strong className="font-bold text-primary">{order.buyer}</strong>
                    <span>{t("vừa mua", "bought")}</span>
                    <strong className="font-semibold text-foreground">{order.productName}</strong>
                    <span className="font-bold text-emerald-400">({formatPrice(order.amount)})</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Thanh lọc danh mục chuẩn GodRoblox có đếm số lượng */}
        <nav aria-label={t("Lọc theo danh mục", "Filter by category")} className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-extrabold uppercase transition-all sm:text-sm ${
              selectedCategory === "all"
                ? "border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25"
                : "border-border bg-card text-foreground hover:border-primary/70 hover:text-primary"
            }`}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>{t("Tất cả", "All")}</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] font-black ${
                selectedCategory === "all"
                  ? "bg-background/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {products.length}
            </span>
          </button>

          {categories.map((category) => {
            const isSelected = selectedCategory === category.slug;
            const count = (productsByCategory[category.name] || []).length;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(category.slug)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-extrabold uppercase transition-all sm:text-sm ${
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25"
                    : "border-border bg-card text-foreground hover:border-primary/70 hover:text-primary"
                }`}
              >
                {category.image_url ? (
                  <img src={category.image_url} alt="" className="h-5 w-5 shrink-0 rounded object-contain" />
                ) : (
                  <Package className="h-4 w-4 shrink-0" />
                )}
                <span>{t(category.name)}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-black ${
                    isSelected
                      ? "bg-background/20 text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </nav>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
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
