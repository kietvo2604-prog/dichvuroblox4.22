import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Header from "@/components/Header";
import ProductSection from "@/components/ProductSection";
import Footer from "@/components/Footer";
import WelcomePopup from "@/components/WelcomePopup";
import { supabase } from "@/integrations/supabase/client";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Hash,
  Layers,
  Loader2,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  X,
  XCircle,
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

type RawAccountRow = {
  id: string;
  product_id: string;
  account_code?: string | null;
  preview_image?: string | null;
  account_note?: string | null;
  custom_price?: number | null;
  status?: string | null;
  is_sold?: boolean | null;
};

type AccountCodeItem = {
  accountId: string;
  productId: string;
  code: string;
  title: string;
  price: number;
  imageUrl: string | null;
  note: string;
  isSold: boolean;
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

const getSecondsUntilMidnight = (): number => {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(23, 59, 59, 999);
  return Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
};

const TELCOS = ["Viettel", "Vinaphone", "Mobifone", "VNMobi", "Zing"];

const Index = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { formatPrice, t } = useStorePrefs();
  const hiddenCheckoutRef = useRef<HTMLDivElement | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [accountRows, setAccountRows] = useState<RawAccountRow[]>([]);
  const [shopDescription, setShopDescription] = useState<string>("");
  const [bannerImage, setBannerImage] = useState<string>("");
  const [activeSlide, setActiveSlide] = useState<number>(0);
  const [recentPurchases, setRecentPurchases] = useState<RecentPurchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewItem, setPreviewItem] = useState<AccountCodeItem | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(getSecondsUntilMidnight);

  // Bộ lọc mã số bên trong danh mục
  const [codeSearch, setCodeSearch] = useState("");
  const [priceFilter, setPriceFilter] = useState<"all" | "under50" | "50to200" | "over200">("all");
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // State khung nạp thẻ nhanh nền trắng
  const [telco, setTelco] = useState("Viettel");
  const [cardAmount, setCardAmount] = useState("");
  const [cardCode, setCardCode] = useState("");
  const [cardSerial, setCardSerial] = useState("");

  const activeCategorySlug = searchParams.get("danh-muc") || "";

  useEffect(() => {
    const fetchData = async () => {
      const [productResult, categoryResult, settingResult, recentResult, accountsResult] = await Promise.all([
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
        (supabase as any)
          .from("product_accounts")
          .select("id, product_id, account_code, preview_image, account_note, custom_price, status, is_sold"),
      ]);

      setProducts((productResult.data as Product[]) || []);
      setCategories((categoryResult.data as Category[]) || []);

      if (!accountsResult?.error && Array.isArray(accountsResult.data)) {
        setAccountRows(accountsResult.data as RawAccountRow[]);
      }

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

  useEffect(() => {
    const slideTimer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % 2);
    }, 6000);
    return () => window.clearInterval(slideTimer);
  }, []);

  useEffect(() => {
    const countdownTimer = window.setInterval(() => {
      setSecondsLeft(getSecondsUntilMidnight());
    }, 1000);
    return () => window.clearInterval(countdownTimer);
  }, []);

  const flashHours = String(Math.floor(secondsLeft / 3600)).padStart(2, "0");
  const flashMinutes = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, "0");
  const flashSeconds = String(secondsLeft % 60).padStart(2, "0");

  // Mỗi danh mục chứa 1 sản phẩm đại diện cùng loại
  const primaryProductByCategory = useMemo(() => {
    const map: Record<string, Product> = {};
    products.forEach((product) => {
      if (!map[product.category]) {
        map[product.category] = product;
      }
    });
    return map;
  }, [products]);

  const accountsByProductId = useMemo(() => {
    const grouped: Record<string, RawAccountRow[]> = {};
    accountRows.forEach((row) => {
      (grouped[row.product_id] ||= []).push(row);
    });
    return grouped;
  }, [accountRows]);

  // Danh sách mã số acc thuộc sản phẩm cùng loại trong từng danh mục
  const codeItemsByCategory = useMemo(() => {
    const result: Record<string, AccountCodeItem[]> = {};

    categories.forEach((cat) => {
      const mainProduct = primaryProductByCategory[cat.name];
      if (!mainProduct) {
        result[cat.name] = [];
        return;
      }

      const rawList = accountsByProductId[mainProduct.id] || [];
      if (rawList.length > 0) {
        result[cat.name] = rawList.map((row, idx) => {
          const sold =
            Boolean(row.is_sold) ||
            (typeof row.status === "string" && row.status.toLowerCase() === "sold");
          return {
            accountId: row.id,
            productId: mainProduct.id,
            code: row.account_code?.trim() || `MS-${String(idx + 1).padStart(3, "0")}`,
            title: mainProduct.name,
            price: Number(row.custom_price ?? mainProduct.price),
            imageUrl: row.preview_image || mainProduct.image_url || cat.image_url || null,
            note: row.account_note || mainProduct.description || mainProduct.name,
            isSold: sold,
          };
        });
      } else if (mainProduct.stock > 0) {
        const count = Math.min(mainProduct.stock, 50);
        result[cat.name] = Array.from({ length: count }, (_, idx) => ({
          accountId: `${mainProduct.id}-slot-${idx + 1}`,
          productId: mainProduct.id,
          code: `MS-${String(idx + 1).padStart(3, "0")}`,
          title: mainProduct.name,
          price: mainProduct.price,
          imageUrl: mainProduct.image_url || cat.image_url || null,
          note: mainProduct.description || mainProduct.name,
          isSold: false,
        }));
      } else {
        result[cat.name] = [];
      }
    });

    return result;
  }, [categories, primaryProductByCategory, accountsByProductId]);

  const categorySlugMap = useMemo(() => {
    const map: Record<string, string> = {};
    categories.forEach((c) => {
      map[c.name] = c.slug;
    });
    return map;
  }, [categories]);

  const flashSaleProducts = useMemo(() => {
    const available = products.filter((p) => p.stock > 0);
    const source = available.length > 0 ? available : products;
    return source.slice(0, 5);
  }, [products]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.slug === activeCategorySlug) || null,
    [categories, activeCategorySlug]
  );

  const activeMainProduct = activeCategory
    ? primaryProductByCategory[activeCategory.name] || null
    : null;

  const filteredCodeItems = useMemo(() => {
    if (!activeCategory) return [];
    const list = codeItemsByCategory[activeCategory.name] || [];

    return list.filter((item) => {
      if (onlyAvailable && item.isSold) return false;
      if (priceFilter === "under50" && item.price >= 50000) return false;
      if (priceFilter === "50to200" && (item.price < 50000 || item.price > 200000)) return false;
      if (priceFilter === "over200" && item.price <= 200000) return false;

      if (codeSearch.trim()) {
        const keyword = codeSearch.trim().toLowerCase().replace(/^#/, "");
        return (
          item.code.toLowerCase().includes(keyword) ||
          item.note.toLowerCase().includes(keyword) ||
          item.title.toLowerCase().includes(keyword)
        );
      }
      return true;
    });
  }, [activeCategory, codeItemsByCategory, codeSearch, priceFilter, onlyAvailable]);

  const handleOpenCategory = (slug: string) => {
    setCodeSearch("");
    setPriceFilter("all");
    setOnlyAvailable(false);
    setSearchParams({ "danh-muc": slug });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBackToCategories = () => {
    setSearchParams({});
  };

  const handleBuySpecificCode = (item: AccountCodeItem) => {
    sessionStorage.setItem("selected_account_code", item.code);
    sessionStorage.setItem("selected_account_id", item.accountId);
    const buyBtn = hiddenCheckoutRef.current?.querySelector("button");
    if (buyBtn) {
      buyBtn.click();
    }
  };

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
      { buyer: "Minh***", productName: "Acc #MS-001 Godhuman + CDK", amount: 50000 },
      { buyer: "Kiet***", productName: "Acc #MS-008 Race V4 Full Gear", amount: 40000 },
      { buyer: "Hoang***", productName: "Acc #MS-015 Level Max 2800", amount: 25000 },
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
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-red-500" />
          </div>
        ) : activeCategory ? (
          /* =====================================================================
             BÊN TRONG DANH MỤC: 1 SẢN PHẨM CÙNG LOẠI CHỨA NHIỀU MÃ SỐ ACC
             ===================================================================== */
          <section className="space-y-5">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <button
                  type="button"
                  onClick={handleBackToCategories}
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-extrabold uppercase text-foreground transition hover:border-red-400 hover:text-red-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{t("Quay lại danh mục", "Back to Categories")}</span>
                </button>

                <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                  <span>{t("Danh mục", "Category")}</span>
                  <span>/</span>
                  <span className="text-orange-red font-extrabold uppercase">
                    {t(activeCategory.name)}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3.5">
                  {activeCategory.image_url || activeMainProduct?.image_url ? (
                    <img
                      src={activeCategory.image_url || activeMainProduct?.image_url || ""}
                      alt={activeCategory.name}
                      className="h-16 w-16 rounded-xl border border-border object-cover shadow-xs"
                    />
                  ) : (
                    <div className="btn-orange-red flex h-16 w-16 items-center justify-center rounded-xl">
                      <Layers className="h-8 w-8" />
                    </div>
                  )}
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-red-600">
                      <Hash className="h-3 w-3" />
                      {t("1 Loại Acc • Nhiều Mã Số", "1 Product Type • Multiple Codes")}
                    </span>
                    <h1 className="text-xl font-black uppercase text-foreground sm:text-2xl">
                      {activeMainProduct ? t(activeMainProduct.name) : t(activeCategory.name)}
                    </h1>
                    {activeMainProduct?.description && (
                      <p className="text-xs font-medium text-muted-foreground">
                        {activeMainProduct.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="rounded-xl border border-border bg-background px-4 py-2 text-center">
                    <p className="text-[11px] font-bold text-muted-foreground">
                      {t("Tổng mã số", "Total Codes")}
                    </p>
                    <p className="text-base font-black text-foreground">
                      {(codeItemsByCategory[activeCategory.name] || []).length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-red-200 bg-red-50/70 px-4 py-2 text-center">
                    <p className="text-[11px] font-bold text-red-600">
                      {t("Chưa bán", "Available")}
                    </p>
                    <p className="text-orange-red text-base font-black">
                      {(codeItemsByCategory[activeCategory.name] || []).filter((i) => !i.isSold).length}
                    </p>
                  </div>
                </div>
              </div>

              {/* Thanh tìm kiếm theo Mã số acc + Lọc giá */}
              <div className="mt-5 grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-12">
                <div className="relative sm:col-span-5">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={codeSearch}
                    onChange={(e) => setCodeSearch(e.target.value)}
                    placeholder={t("Tìm theo mã số (VD: MS-001)...", "Search by code (e.g. MS-001)...")}
                    className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-xs font-medium text-foreground outline-none focus:border-red-500"
                  />
                </div>

                <div className="sm:col-span-4">
                  <select
                    value={priceFilter}
                    onChange={(e) => setPriceFilter(e.target.value as "all" | "under50" | "50to200" | "over200")}
                    className="h-10 w-full rounded-lg border border-border bg-background px-3 text-xs font-bold text-foreground outline-none focus:border-red-500"
                  >
                    <option value="all">{t("Tất cả mức giá", "All Prices")}</option>
                    <option value="under50">{t("Dưới 50.000đ", "Under 50,000đ")}</option>
                    <option value="50to200">{t("Từ 50.000đ - 200.000đ", "50,000đ - 200,000đ")}</option>
                    <option value="over200">{t("Trên 200.000đ", "Over 200,000đ")}</option>
                  </select>
                </div>

                <label className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-bold text-foreground select-none hover:border-red-400 sm:col-span-3">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                    className="h-4 w-4 accent-red-600"
                  />
                  <span>{t("Chỉ hiện acc chưa bán", "Available only")}</span>
                </label>
              </div>
            </div>

            {/* Lưới các Mã số acc bên trong sản phẩm cùng loại */}
            {filteredCodeItems.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card py-14 text-center">
                <p className="text-sm font-bold text-muted-foreground">
                  {t("Hiện chưa có mã số acc nào trong mục này.", "No account codes available here.")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {filteredCodeItems.map((item) => (
                  <div
                    key={item.accountId}
                    className="neon-card group flex flex-col justify-between overflow-hidden rounded-2xl"
                  >
                    <div>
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

                        <span className="btn-orange-red absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-black shadow">
                          <Hash className="h-3 w-3" />
                          {item.code}
                        </span>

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
                          onClick={() => handleBuySpecificCode(item)}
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
            )}

            {/* Giữ ProductSection ẩn để tái sử dụng nguyên vẹn modal thanh toán hiện tại */}
            {activeMainProduct && (
              <div ref={hiddenCheckoutRef} className="hidden" aria-hidden="true">
                <ProductSection
                  title={t(activeMainProduct.name)}
                  imageUrl={activeMainProduct.image_url || undefined}
                  products={[
                    {
                      id: activeMainProduct.id,
                      name: activeMainProduct.name,
                      price: formatPrice(activeMainProduct.price),
                      numericPrice: activeMainProduct.price,
                      stock: activeMainProduct.stock,
                      description: activeMainProduct.description || "",
                      product_type: activeMainProduct.product_type,
                      account_availability: activeMainProduct.account_availability,
                    },
                  ]}
                />
              </div>
            )}
          </section>
        ) : (
          /* =====================================================================
             TRANG CHỦ: MỖI DANH MỤC HIỂN THỊ 1 LOẠI SẢN PHẨM CHỨA NHIỀU MÃ SỐ
             ===================================================================== */
          <>
            <section aria-label={t("Banner và nạp nhanh", "Hero banner and quick deposit")} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:col-span-8 flex flex-col justify-between min-h-[295px]">
                {bannerImage && activeSlide === 1 ? (
                  <img
                    src={bannerImage}
                    alt="ShopKietZ Banner"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="relative flex flex-1 flex-col justify-between p-6 sm:p-8">
                    <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-orange-500/10 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-rose-500/10 blur-3xl" />

                    <div className="relative z-10 space-y-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="btn-orange-red inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
                          <Flame className="h-3.5 w-3.5" />
                          {activeSlide === 0
                            ? t("SHOP ACC & CÀY THUÊ UY TÍN SỐ 1", "#1 AUTOMATED ROBLOX STORE")
                            : t("CHỌN ĐÚNG MÃ SỐ ACC BẠN THÍCH", "PICK YOUR EXACT ACCOUNT CODE")}
                        </span>
                        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-bold text-muted-foreground">
                          {t("Giao tự động 3s", "3s Auto Delivery")}
                        </span>
                      </div>

                      <h1 className="text-2xl font-black uppercase tracking-tight text-foreground sm:text-4xl">
                        {activeSlide === 0 ? (
                          <>
                            SHOPKIETZ <span className="text-orange-red">BLOX FRUITS</span>
                          </>
                        ) : (
                          <>
                            MỖI DANH MỤC <span className="text-orange-red">1 LOẠI ACC VIP</span>
                          </>
                        )}
                      </h1>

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

              {/* Khung Nạp Thẻ Cào & Chuyển Khoản nền trắng bên phải */}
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

            {/* Dải Săn Sale Giảm Giá (Tích hợp trực tiếp, không cần file ngoài) */}
            {flashSaleProducts.length > 0 && (
              <section
                aria-label={t("Săn Sale Giảm Giá", "Flash Sale")}
                className="god-sale-banner relative overflow-hidden rounded-2xl p-4 shadow-md sm:p-5"
              >
                <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl" />

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-white">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 backdrop-blur-xs">
                        <Flame className="h-4 w-4 fill-amber-200 text-amber-200" />
                      </span>
                      <h2 className="text-base font-black italic tracking-tight text-white drop-shadow-xs sm:text-xl">
                        {t("Săn Sale Giảm Giá Nha Anh Em", "Daily Flash Sale Deals")}
                      </h2>
                    </div>

                    <div className="inline-flex flex-col items-center rounded-xl bg-white px-5 py-1.5 shadow-xs">
                      <span className="text-orange-red text-sm font-black tracking-wide sm:text-base">
                        00:00 - 23:59
                      </span>
                      <span className="text-[11px] font-bold text-slate-700">
                        {t("Đang diễn ra", "Happening now")}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-white">
                    <span className="mr-1 hidden text-xs font-extrabold uppercase tracking-wider text-white/90 sm:inline">
                      {t("Kết thúc sau:", "Ends in:")}
                    </span>
                    {[flashHours, flashMinutes, flashSeconds].map((unit, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-sm font-black text-[#E11D48] shadow-xs">
                          {unit}
                        </span>
                        {idx < 2 && <span className="font-black text-white">:</span>}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
                  {flashSaleProducts.map((product) => {
                    const shortCode = `MS-${product.id.slice(0, 4).toUpperCase()}`;
                    const targetSlug = categorySlugMap[product.category];
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          if (targetSlug) handleOpenCategory(targetSlug);
                        }}
                        className="group flex flex-col overflow-hidden rounded-xl bg-white text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-red-950 p-2 text-center">
                              <Sparkles className="h-5 w-5 text-amber-400" />
                              <span className="mt-1 line-clamp-1 text-[10px] font-extrabold uppercase text-white/90">
                                {product.category}
                              </span>
                            </div>
                          )}

                          <span className="btn-orange-red absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-black uppercase">
                            <Zap className="h-2.5 w-2.5" />
                            Sale
                          </span>

                          <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                            {shortCode}
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-2.5">
                          <p className="line-clamp-1 text-xs font-bold text-slate-800 group-hover:text-red-600">
                            {product.name}
                          </p>
                          <div className="mt-1.5 flex items-baseline gap-1">
                            <span className="text-[11px] font-bold text-slate-600">
                              {t("Giá:", "Price:")}
                            </span>
                            <span className="text-orange-red text-xs font-black sm:text-sm">
                              {formatPrice(product.price)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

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

            {/* Lưới Danh Mục: Mỗi danh mục chứa 1 sản phẩm cùng loại */}
            <section aria-label={t("Danh mục loại sản phẩm", "Product Categories")} className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <span className="btn-orange-red flex h-8 w-8 items-center justify-center rounded-lg">
                    <Layers className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-black uppercase tracking-wide text-foreground sm:text-base">
                      {t("DANH MỤC SẢN PHẨM THEO MÃ SỐ", "ACCOUNT CATEGORIES BY CODE")}
                    </h2>
                    <p className="text-[11px] text-muted-foreground">
                      {t("Mỗi danh mục gồm 1 loại acc với nhiều mã số riêng biệt bên trong", "Each category contains 1 account type with multiple individual codes")}
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-extrabold text-foreground">
                  {categories.length} {t("danh mục", "categories")}
                </span>
              </div>

              {categories.length === 0 ? (
                <p className="rounded-xl border border-border bg-card py-12 text-center text-muted-foreground">
                  {t("Chưa có danh mục nào.", "No categories available.")}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {categories.map((category) => {
                    const mainProduct = primaryProductByCategory[category.name];
                    const codeItems = codeItemsByCategory[category.name] || [];
                    const availableCount = codeItems.filter((i) => !i.isSold).length;
                    const coverImage =
                      category.image_url || mainProduct?.image_url || null;

                    return (
                      <div
                        key={category.id}
                        onClick={() => handleOpenCategory(category.slug)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleOpenCategory(category.slug);
                          }
                        }}
                        className="neon-card group cursor-pointer overflow-hidden rounded-2xl flex flex-col justify-between"
                      >
                        <div>
                          <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                            {coverImage ? (
                              <img
                                src={coverImage}
                                alt={category.name}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-red-950 p-4 text-center">
                                <Package className="h-9 w-9 text-amber-400" />
                                <span className="mt-1.5 text-xs font-black uppercase text-white/90">
                                  {category.name}
                                </span>
                              </div>
                            )}

                            <span className="btn-orange-red absolute right-2.5 top-2.5 rounded-md px-2 py-0.5 text-[10px] font-black uppercase shadow">
                              {t("Tự động", "Auto")}
                            </span>
                          </div>

                          <div className="space-y-2 p-4 text-center">
                            <h3 className="line-clamp-1 text-sm font-black uppercase text-foreground group-hover:text-red-600 transition-colors sm:text-base">
                              {t(category.name)}
                            </h3>

                            {mainProduct && (
                              <p className="line-clamp-1 text-xs font-semibold text-muted-foreground">
                                {t(mainProduct.name)}
                              </p>
                            )}

                            <div className="flex items-center justify-center gap-3 text-xs">
                              <span className="text-muted-foreground">
                                {t("Hiện có:", "Available:")}{" "}
                                <strong className="text-orange-red font-black">
                                  {availableCount} {t("mã số", "codes")}
                                </strong>
                              </span>
                              <span className="text-border">|</span>
                              <span className="text-muted-foreground">
                                {t("Tổng:", "Total:")}{" "}
                                <strong className="font-bold text-foreground">{codeItems.length}</strong>
                              </span>
                            </div>

                            {mainProduct && mainProduct.price > 0 && (
                              <p className="text-xs font-semibold text-muted-foreground">
                                {t("Giá:", "Price:")}{" "}
                                <span className="text-orange-red font-black">
                                  {formatPrice(mainProduct.price)}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="px-4 pb-4">
                          <button
                            type="button"
                            className="btn-orange-red inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-black uppercase tracking-wide"
                          >
                            <Eye className="h-4 w-4" />
                            <span>{t("Xem danh sách mã acc", "View Account Codes")}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* Modal xem nhanh thông số & ảnh mã số acc */}
        {previewItem && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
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
                      handleBuySpecificCode(chosen);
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
      </main>

      <Footer />
    </div>
  );
};

export default Index;
