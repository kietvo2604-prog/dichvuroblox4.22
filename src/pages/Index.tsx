import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Header from "@/components/Header";
import ProductSection from "@/components/ProductSection";
import Footer from "@/components/Footer";
import WelcomePopup from "@/components/WelcomePopup";
import { supabase } from "@/integrations/supabase/client";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Home,
  Loader2,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trophy,
  X,
  Zap,
} from "lucide-react";

type Category = {
  id: string;
  name: string;
  slug: string;
  image_url: string | null;
  sort_order: number;
};

type Product = {
  id: string;
  name: string;
  price: number;
  original_price?: number | null;
  discount_percent?: number | null;
  sold_count?: number | null;
  stock: number;
  description: string | null;
  category: string;
  category_id?: string | null;
  image_url: string | null;
  product_type?: string;
  account_availability?: string | null;
  status?: string | null;
  is_active?: boolean | null;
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
  timeLabel?: string;
};

type TopDepositor = {
  rank: number;
  name: string;
  amount: number;
};

const normalizeKey = (val?: string | null): string => (val || "").trim().toLowerCase();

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

const formatVndComma = (value: number): string => {
  return `${Math.round(value).toLocaleString("en-US")}đ`;
};

const getSecondsUntilMidnight = (): number => {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(23, 59, 59, 999);
  return Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
};

const TELCOS = ["Viettel", "Vinaphone", "Mobifone", "VNMobi", "Zing"];
const ITEMS_PER_PAGE = 8;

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
  const [topDepositors, setTopDepositors] = useState<TopDepositor[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewItem, setPreviewItem] = useState<AccountCodeItem | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(getSecondsUntilMidnight);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedTabCategoryId, setSelectedTabCategoryId] = useState<string | null>(null);
  const [rightPanelTab, setRightPanelTab] = useState<"topup" | "ranking">("topup");

  // State khung nạp thẻ nhanh nền trắng
  const [telco, setTelco] = useState("Viettel");
  const [cardAmount, setCardAmount] = useState("");
  const [cardCode, setCardCode] = useState("");
  const [cardSerial, setCardSerial] = useState("");

  const activeProductId = searchParams.get("san-pham") || "";
  const activeCategorySlug = searchParams.get("danh-muc") || "";
  const searchQuery = (searchParams.get("search") || "").trim();

  useEffect(() => {
    const fetchData = async () => {
      const [
        productResult,
        categoryResult,
        settingResult,
        recentResult,
        accountsResult,
        profilesResult,
      ] = await Promise.all([
        supabase.from("products").select("*").order("price"),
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
        (supabase as any)
          .from("profiles")
          .select("id, display_name, username, email, balance, total_deposited")
          .order("balance", { ascending: false })
          .limit(5),
      ]);

      const rawProducts = (productResult.data as Product[]) || [];
      const visibleProducts = rawProducts.filter(
        (p) =>
          (p.is_active !== false) &&
          (!p.status || p.status.toLowerCase() === "active")
      );
      setProducts(visibleProducts);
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
            timeLabel: "Vừa xong",
          }));
        setRecentPurchases(mappedRecent);
      }

      if (!profilesResult?.error && Array.isArray(profilesResult.data)) {
        const ranked: TopDepositor[] = profilesResult.data
          .map((row: Record<string, unknown>) => ({
            name: maskUsername(
              String(row.display_name ?? row.username ?? row.email ?? "")
            ),
            amount: Number(row.total_deposited ?? row.balance ?? 0),
          }))
          .filter((item) => item.amount > 0)
          .sort((a, b) => b.amount - a.amount)
          .slice(0, 5)
          .map((item, idx) => ({
            rank: idx + 1,
            name: item.name,
            amount: item.amount,
          }));
        setTopDepositors(ranked);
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

  const getProductsForCategory = (category: Category): Product[] => {
    const nameKey = normalizeKey(category.name);
    const slugKey = normalizeKey(category.slug);
    const idKey = normalizeKey(category.id);
    const q = normalizeKey(searchQuery);

    return products.filter((p) => {
      const prodCat = normalizeKey(p.category);
      const prodCatId = normalizeKey(p.category_id);
      const matchesCat =
        prodCat === nameKey ||
        (slugKey && prodCat === slugKey) ||
        (idKey && (prodCat === idKey || prodCatId === idKey));

      if (!matchesCat) return false;

      if (q) {
        return (
          normalizeKey(p.name).includes(q) ||
          normalizeKey(p.description).includes(q) ||
          nameKey.includes(q)
        );
      }
      return true;
    });
  };

  const accountsByProductId = useMemo(() => {
    const grouped: Record<string, RawAccountRow[]> = {};
    accountRows.forEach((row) => {
      (grouped[row.product_id] ||= []).push(row);
    });
    return grouped;
  }, [accountRows]);

  const codeItemsByProductId = useMemo(() => {
    const result: Record<string, AccountCodeItem[]> = {};

    products.forEach((product) => {
      const rawList = accountsByProductId[product.id] || [];
      if (rawList.length > 0) {
        result[product.id] = rawList.map((row, idx) => {
          const sold =
            Boolean(row.is_sold) ||
            (typeof row.status === "string" && row.status.toLowerCase() === "sold");
          const cleanCode = (row.account_code || "").trim().replace(/^#/, "");
          return {
            accountId: row.id,
            productId: product.id,
            code: cleanCode || String(82100 + idx + 1),
            title: product.name,
            price: Number(row.custom_price ?? product.price),
            imageUrl: row.preview_image || product.image_url || null,
            note: row.account_note || product.description || product.name,
            isSold: sold,
          };
        });
      } else if (product.stock > 0) {
        const count = Math.min(product.stock, 50);
        result[product.id] = Array.from({ length: count }, (_, idx) => ({
          accountId: `${product.id}-slot-${idx + 1}`,
          productId: product.id,
          code: String(82100 + idx + 1),
          title: product.name,
          price: product.price,
          imageUrl: product.image_url || null,
          note: product.description || product.name,
          isSold: false,
        }));
      } else {
        result[product.id] = [];
      }
    });

    return result;
  }, [products, accountsByProductId]);

  const flashSaleProducts = useMemo(() => {
    const available = products.filter((p) => p.stock > 0);
    const source = available.length > 0 ? available : products;
    return source.slice(0, 5);
  }, [products]);

  const visibleCategories = useMemo(() => {
    let list = categories;
    if (selectedTabCategoryId) {
      list = list.filter((c) => c.id === selectedTabCategoryId);
    }
    if (searchQuery) {
      const q = normalizeKey(searchQuery);
      list = list.filter(
        (c) =>
          normalizeKey(c.name).includes(q) || getProductsForCategory(c).length > 0
      );
    }
    return list;
  }, [categories, selectedTabCategoryId, searchQuery, products]);

  const activeCategory = useMemo(() => {
    if (!activeCategorySlug) return null;
    return (
      categories.find(
        (c) => normalizeKey(c.slug) === normalizeKey(activeCategorySlug) || c.id === activeCategorySlug
      ) || null
    );
  }, [activeCategorySlug, categories]);

  const activeProduct = useMemo(() => {
    if (activeProductId) {
      return products.find((p) => p.id === activeProductId) || null;
    }
    if (activeCategory) {
      const list = getProductsForCategory(activeCategory);
      return list[0] || null;
    }
    return null;
  }, [activeProductId, activeCategory, products]);

  const isDetailView = Boolean(activeProduct || activeCategory);

  const detailTitle = activeProduct
    ? activeProduct.name
    : activeCategory
      ? activeCategory.name
      : "";

  const activeCodeItems = useMemo(() => {
    if (!activeProduct) return [];
    return codeItemsByProductId[activeProduct.id] || [];
  }, [activeProduct, codeItemsByProductId]);

  const totalPages = Math.max(1, Math.ceil(activeCodeItems.length / ITEMS_PER_PAGE));

  const paginatedCodeItems = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return activeCodeItems.slice(start, start + ITEMS_PER_PAGE);
  }, [activeCodeItems, currentPage, totalPages]);

  const handleOpenProductCodes = (productId: string) => {
    setCurrentPage(1);
    setSearchParams({ "san-pham": productId });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenEmptyCategory = (category: Category) => {
    setCurrentPage(1);
    setSearchParams({ "danh-muc": category.slug || category.id });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBackToHome = () => {
    setCurrentPage(1);
    setSearchParams({});
    window.scrollTo({ top: 0, behavior: "smooth" });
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

  const recentFeed = useMemo(() => {
    const fallback: RecentPurchase[] = [
      { buyer: "Minh***", productName: "Acc #82118 Tộc V4 Ghoul Full Gear", amount: 200000, timeLabel: "1 phút trước" },
      { buyer: "Kiet***", productName: "Acc #82120 100% Trái Lôi", amount: 50000, timeLabel: "3 phút trước" },
      { buyer: "Hoang***", productName: "Acc #82121 Túi Mù 199K", amount: 199000, timeLabel: "5 phút trước" },
      { buyer: "Tuan***", productName: "Acc #82125 Godhuman + CDK", amount: 80000, timeLabel: "8 phút trước" },
    ];
    return recentPurchases.length > 0 ? recentPurchases : fallback;
  }, [recentPurchases]);

  const tickerItems = useMemo(() => [...recentFeed, ...recentFeed], [recentFeed]);

  const rankingDisplay = useMemo(() => {
    if (topDepositors.length > 0) return topDepositors;
    return [
      { rank: 1, name: "Kiet***", amount: 2500000 },
      { rank: 2, name: "Minh***", amount: 1850000 },
      { rank: 3, name: "Hoang***", amount: 1200000 },
      { rank: 4, name: "Thanh***", amount: 850000 },
      { rank: 5, name: "Duy***", amount: 500000 },
    ];
  }, [topDepositors]);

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
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      {/* Hiệu ứng nổi thẻ & viền sáng nhấp nháy chuyển màu đỏ sang cam nhạt */}
      <style>{`
        @keyframes categoryRedOrangeGlow {
          0%, 100% {
            border-color: #ef4444;
            box-shadow: 0 14px 28px -6px rgba(239, 68, 68, 0.34), 0 0 0 3px rgba(239, 68, 68, 0.32);
          }
          50% {
            border-color: #fdba74;
            box-shadow: 0 18px 34px -6px rgba(251, 146, 60, 0.42), 0 0 0 4px rgba(253, 186, 116, 0.55);
          }
        }
        .category-card-glow {
          border: 2px solid transparent;
          transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease, box-shadow 0.25s ease;
        }
        .category-card-glow:hover {
          transform: translateY(-6px);
          animation: categoryRedOrangeGlow 1.1s infinite ease-in-out;
        }
      `}</style>

      <WelcomePopup />
      <Header />

      {/* MarqueeBanner: Dải thông báo & giao dịch chạy ngang ngay dưới Header */}
      <div className="border-b border-orange-100 bg-gradient-to-r from-[#FFF7ED] via-white to-[#FFF1F2]">
        <div className="mx-auto flex max-w-7xl items-center gap-3 overflow-hidden px-4 py-2">
          <span className="btn-orange-red flex shrink-0 items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-black uppercase">
            <Sparkles className="h-3 w-3" />
            <span>{t("Giao dịch mới", "Live")}</span>
          </span>
          <div className="flex-1 overflow-hidden whitespace-nowrap">
            <div className="animate-god-marquee gap-8 text-xs text-slate-600">
              {tickerItems.map((order, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  <strong className="font-extrabold text-slate-900">{order.buyer}</strong>
                  <span>{t("vừa mua", "bought")}</span>
                  <strong className="font-bold text-[#EA580C]">{order.productName}</strong>
                  <span className="font-extrabold text-[#DC2626]">({formatVndComma(order.amount)})</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6">
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-red-500" />
          </div>
        ) : isDetailView ? (
          /* =====================================================================
             BÊN TRONG 1 DANH MỤC:
             - Nếu chưa có hàng -> Hiện thông báo "Đang hết hàng"
             - Nếu có hàng -> Hiện lưới 4 cột mã số acc + nút "Múc bằng ngay"
             ===================================================================== */
          <section className="space-y-4">
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleBackToHome}
                className="text-xs font-black uppercase tracking-wide text-slate-900 transition hover:text-[#EA580C] sm:text-sm"
              >
                {t("DANH MỤC", "CATEGORIES")}
              </button>

              <h1 className="text-xs font-black uppercase tracking-wide text-[#DC2626] sm:text-sm">
                {t(detailTitle)}
              </h1>
            </div>

            {paginatedCodeItems.length === 0 ? (
              <div className="flex min-h-[54vh] items-center justify-center py-8">
                <div className="w-full max-w-[420px] rounded-2xl bg-white px-7 py-9 text-center shadow-[0_10px_30px_rgba(15,23,42,0.07)] ring-1 ring-slate-100">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFE4E6] text-[#F43F5E]">
                    <Package className="h-7 w-7 stroke-[2]" />
                  </div>

                  <h2 className="mt-4 text-lg font-black text-slate-900">
                    {t("Đang hết hàng", "Out of stock")}
                  </h2>

                  <p className="mx-auto mt-2 max-w-[300px] text-xs font-semibold leading-relaxed text-slate-500">
                    {t(
                      "Danh mục này tạm thời hết tài khoản. Shop đang cập nhật thêm, bạn quay lại sau nhé!",
                      "This category is temporarily out of accounts. Please check back later!"
                    )}
                  </p>

                  <button
                    type="button"
                    onClick={handleBackToHome}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F43F5E] via-[#F97316] to-[#FB923C] px-6 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(249,115,22,0.35)] transition hover:opacity-95"
                  >
                    <Home className="h-3.5 w-3.5" />
                    <span>{t("Xem danh mục khác", "Browse other categories")}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {paginatedCodeItems.map((item) => (
                    <div
                      key={item.accountId}
                      className="category-card-glow group overflow-hidden rounded-2xl bg-white p-2.5 shadow-[0_2px_12px_rgba(15,23,42,0.06)]"
                    >
                      <div
                        onClick={() => setPreviewItem(item)}
                        className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-xl bg-slate-900"
                      >
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={`#${item.code} - ${item.title}`}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-red-950 p-3 text-center">
                            <Sparkles className="h-7 w-7 text-amber-400" />
                            <span className="mt-1 text-xs font-black text-white">
                              #{item.code}
                            </span>
                          </div>
                        )}

                        <span className="absolute left-2 top-2 rounded-full bg-black/80 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-2xs">
                          #{item.code}
                        </span>

                        {item.isSold && (
                          <span className="absolute right-2 top-2 rounded-full bg-slate-900/90 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-slate-300">
                            {t("Đã bán", "Sold")}
                          </span>
                        )}
                      </div>

                      <div className="px-0.5 pt-2.5 pb-0.5">
                        <p
                          onClick={() => setPreviewItem(item)}
                          className="cursor-pointer line-clamp-1 text-xs font-bold uppercase text-slate-500 transition-colors group-hover:text-slate-800"
                        >
                          {t(item.title)}
                        </p>

                        <p className="mt-0.5 text-sm font-black text-[#EA580C] sm:text-base">
                          {formatVndComma(item.price)}
                        </p>

                        <button
                          type="button"
                          disabled={item.isSold}
                          onClick={() => handleBuySpecificCode(item)}
                          className="mt-2.5 w-full rounded-lg bg-gradient-to-r from-[#FF512F] to-[#F97316] py-2 text-center text-xs font-extrabold text-white shadow-2xs transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {item.isSold ? t("Đã bán", "Sold") : t("Múc bằng ngay", "Buy Now")}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-1.5 pt-4">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    aria-label="Trang trước"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-orange-400 hover:text-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => {
                    const isActive = page === currentPage;
                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => {
                          setCurrentPage(page);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold transition ${
                          isActive
                            ? "bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white shadow-2xs"
                            : "border border-slate-200 bg-white text-slate-700 hover:border-orange-400 hover:text-orange-600"
                        }`}
                      >
                        {page}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    aria-label="Trang sau"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-orange-400 hover:text-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}

            {activeProduct && (
              <div ref={hiddenCheckoutRef} className="hidden" aria-hidden="true">
                <ProductSection
                  title={t(activeProduct.name)}
                  imageUrl={activeProduct.image_url || undefined}
                  products={[
                    {
                      id: activeProduct.id,
                      name: activeProduct.name,
                      price: formatPrice(activeProduct.price),
                      numericPrice: activeProduct.price,
                      stock: activeProduct.stock,
                      description: activeProduct.description || "",
                      product_type: activeProduct.product_type,
                      account_availability: activeProduct.account_availability,
                    },
                  ]}
                />
              </div>
            )}
          </section>
        ) : (
          /* =====================================================================
             TRANG CHỦ:
             1. BannerCarousel + Hero Banner (trái) & Nạp Nhanh / Top Nạp (phải)
             2. Săn Sale Giảm Giá
             3. Thanh Tab Lọc Nhanh Danh Mục ("Tất cả" + từng danh mục)
             4. Các khối Danh Mục (Danh mục TÊN -> Thẻ loại acc)
             5. Giao dịch gần đây
             ===================================================================== */
          <>
            <section
              aria-label={t("Banner và nạp nhanh", "Hero banner and quick deposit")}
              className="grid grid-cols-1 gap-4 lg:grid-cols-12"
            >
              {/* BannerCarousel & Hero Banner bên trái */}
              <div className="relative overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 lg:col-span-8 flex flex-col justify-between min-h-[310px]">
                {bannerImage && activeSlide === 1 ? (
                  <div className="relative h-full w-full min-h-[310px]">
                    <img
                      src={bannerImage}
                      alt="DichVuRoblox4 Banner"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute bottom-4 right-4 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveSlide(0)}
                        aria-label="Slide trước"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow transition hover:text-orange-600"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSlide(0)}
                        aria-label="Slide tiếp"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow transition hover:text-orange-600"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="relative flex flex-1 flex-col justify-between p-6 sm:p-8">
                    <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-orange-500/10 blur-2xl animate-pulse" />
                    <div className="pointer-events-none absolute -bottom-12 -left-12 h-52 w-52 rounded-full bg-rose-500/10 blur-2xl animate-pulse" />

                    <div className="relative z-10 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="btn-orange-red inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
                          <Flame className="h-3.5 w-3.5" />
                          {t("SHOP ACC & CÀY THUÊ UY TÍN SỐ 1", "#1 AUTOMATED ROBLOX STORE")}
                        </span>
                        <span className="rounded-full bg-orange-50 px-3 py-1 text-[11px] font-bold text-[#EA580C]">
                          🔥 {t("Giá rẻ nhất", "Best Prices")}
                        </span>
                        <span className="rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold text-[#DC2626]">
                          ⚡ {t("Tự động 24/7", "24/7 Auto")}
                        </span>
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                          🔒 {t("Bảo hành 100%", "100% Warranty")}
                        </span>
                      </div>

                      <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900 sm:text-4xl">
                        🎮 DichVuRoblox4 <span className="text-orange-red">BLOX FRUITS</span>
                      </h1>

                      <p className="text-xs font-bold text-slate-600 sm:text-sm">
                        {t(
                          "Thiên đường ACC Roblox uy tín — Giao dịch tự động 24/7",
                          "Trusted Roblox Account Store — 24/7 Automated Delivery"
                        )}
                      </p>

                      <div className="storefront-announcement rounded-xl border border-slate-200/80 bg-slate-50/90 px-4 py-2.5">
                        {isHtmlDescription ? (
                          <div
                            className="text-xs font-bold uppercase leading-relaxed text-slate-800 sm:text-sm"
                            dangerouslySetInnerHTML={{ __html: sanitizeHtml(shopDescription) }}
                          />
                        ) : descriptionLines.length > 0 ? (
                          <div className="space-y-1 text-xs font-bold uppercase leading-relaxed text-slate-800 sm:text-sm">
                            {descriptionLines.map((line, idx) => (
                              <p key={idx}>{renderFormattedLine(line, t)}</p>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs font-bold uppercase leading-relaxed text-slate-800 sm:text-sm">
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

                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-4">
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
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold uppercase text-slate-800 transition hover:border-orange-400 hover:text-orange-600 sm:text-sm"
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
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-orange-400 hover:text-orange-500"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveSlide((prev) => (prev + 1) % 2)}
                          aria-label="Slide tiếp"
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-orange-400 hover:text-orange-500"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Cột phải: Chuyển đổi giữa Nạp Thẻ Nhanh & Top Nạp Tháng (TopUpRanking) */}
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 lg:col-span-4 flex flex-col justify-between space-y-3">
                {/* Tab header chuyển đổi Nạp Thẻ / Top Nạp */}
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("topup")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold uppercase transition ${
                      rightPanelTab === "topup"
                        ? "bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>{t("Nạp thẻ", "Top Up")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("ranking")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold uppercase transition ${
                      rightPanelTab === "ranking"
                        ? "bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>{t("Top nạp", "Top Rank")}</span>
                  </button>
                </div>

                {rightPanelTab === "topup" ? (
                  <>
                    <form onSubmit={handleQuickCardSubmit} className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-black uppercase tracking-wide text-slate-900">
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
                                  : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-900"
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
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-red-500"
                      >
                        <option value="">{t("Chọn mệnh giá (sai mất thẻ)", "Select card value")}</option>
                        <option value="10000">10,000đ</option>
                        <option value="20000">20,000đ</option>
                        <option value="50000">50,000đ</option>
                        <option value="100000">100,000đ</option>
                        <option value="200000">200,000đ</option>
                        <option value="500000">500,000đ</option>
                      </select>

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={cardCode}
                          onChange={(e) => setCardCode(e.target.value)}
                          placeholder={t("Mã thẻ", "Card code")}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-red-500"
                        />
                        <input
                          type="text"
                          value={cardSerial}
                          onChange={(e) => setCardSerial(e.target.value)}
                          placeholder={t("Số seri", "Serial")}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-red-500"
                        />
                      </div>

                      <button
                        type="submit"
                        className="btn-orange-red w-full rounded-lg py-2 text-xs font-extrabold uppercase tracking-wide"
                      >
                        {t("Nạp thẻ ngay", "Submit Card")}
                      </button>
                    </form>

                    <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-black uppercase text-slate-900">
                          {t("CHUYỂN KHOẢN", "BANK TRANSFER")}
                        </span>
                        <span className="text-slate-500">
                          {t("Cộng tiền tự động", "Auto credit")}
                        </span>
                      </div>
                      <Link
                        to="/nap-tien"
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-bold text-slate-800 transition hover:border-red-400"
                      >
                        <span className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-red-500" />
                          <span>{t("Ngân Hàng / QR Auto 24/7", "Bank / QR Auto 24/7")}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </Link>
                    </div>
                  </>
                ) : (
                  /* Bảng Xếp Hạng Top Nạp Tháng */
                  <div className="flex flex-1 flex-col justify-between space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-slate-900">
                        <Crown className="h-4 w-4 text-amber-500" />
                        <span>{t("TOP NẠP THÁNG", "TOP DEPOSITORS")}</span>
                      </h2>
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-700">
                        VIP
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {rankingDisplay.map((entry) => {
                        const badgeStyle =
                          entry.rank === 1
                            ? "bg-gradient-to-r from-amber-400 to-orange-500 text-white"
                            : entry.rank === 2
                              ? "bg-slate-300 text-slate-800"
                              : entry.rank === 3
                                ? "bg-amber-700/80 text-white"
                                : "bg-slate-100 text-slate-600";

                        return (
                          <div
                            key={entry.rank}
                            className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ${badgeStyle}`}
                              >
                                {entry.rank}
                              </span>
                              <span className="font-extrabold text-slate-800">
                                {entry.name}
                              </span>
                            </div>
                            <span className="font-black text-[#DC2626]">
                              {formatVndComma(entry.amount)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <Link
                      to="/nap-tien"
                      className="btn-orange-red block w-full rounded-lg py-2 text-center text-xs font-extrabold uppercase tracking-wide"
                    >
                      {t("Đua Top Nạp Ngay", "Top Up to Rank")}
                    </Link>
                  </div>
                )}
              </div>
            </section>

            {/* Dải Săn Sale Giảm Giá */}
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
                    const shortCode = `#${product.id.slice(0, 5).toUpperCase()}`;
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handleOpenProductCodes(product.id)}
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

                          <span className="btn-orange-red absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-black uppercase">
                            -50%
                          </span>

                          <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {shortCode}
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-2.5">
                          <p className="line-clamp-1 text-xs font-bold text-slate-800 group-hover:text-red-600">
                            {product.name}
                          </p>
                          <div className="mt-1.5 flex items-baseline gap-1.5">
                            <span className="text-xs font-black text-[#DC2626] sm:text-sm">
                              {formatVndComma(product.price)}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-400 line-through">
                              {formatVndComma(
                                product.original_price && product.original_price > product.price
                                  ? product.original_price
                                  : product.price * 2
                              )}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Thanh Tab Lọc Nhanh Danh Mục (từ Index.tsx tham khảo: Tất cả + các danh mục) */}
            {categories.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-2xs ring-1 ring-slate-200/70">
                <button
                  type="button"
                  onClick={() => setSelectedTabCategoryId(null)}
                  className={`rounded-xl px-4 py-2 text-xs font-extrabold uppercase transition-all ${
                    !selectedTabCategoryId
                      ? "bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-orange-50 hover:text-[#EA580C]"
                  }`}
                >
                  {t("Tất cả", "All")}
                </button>
                {categories.map((cat) => {
                  const active = selectedTabCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedTabCategoryId(cat.id)}
                      className={`rounded-xl px-4 py-2 text-xs font-extrabold uppercase transition-all ${
                        active
                          ? "bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-orange-50 hover:text-[#EA580C]"
                      }`}
                    >
                      {t(cat.name)}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Hiển thị từ khóa tìm kiếm nếu khách tìm trên Header */}
            {searchQuery && (
              <div className="flex items-center justify-between rounded-xl bg-white px-4 py-2.5 text-xs shadow-2xs ring-1 ring-slate-200/70">
                <p className="flex items-center gap-2 text-slate-600">
                  <Search className="h-4 w-4 text-[#EA580C]" />
                  <span>
                    {t("Kết quả tìm kiếm cho:", "Search results for:")}{" "}
                    <strong className="font-extrabold text-[#DC2626]">"{searchQuery}"</strong>
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => setSearchParams({})}
                  className="font-bold text-slate-500 hover:text-[#DC2626]"
                >
                  {t("Xóa lọc", "Clear")}
                </button>
              </div>
            )}

            {/* Danh sách các Danh mục */}
            {visibleCategories.length === 0 ? (
              <div className="rounded-2xl bg-white py-14 text-center shadow-2xs ring-1 ring-slate-100">
                <p className="text-base font-bold text-slate-500">
                  {t("Không tìm thấy sản phẩm hoặc danh mục nào", "No products or categories found")}
                </p>
              </div>
            ) : (
              <div className="space-y-9">
                {visibleCategories.map((category) => {
                  const categoryProducts = getProductsForCategory(category);

                  return (
                    <section key={category.id} className="space-y-4">
                      <h2 className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
                        <span>{t("Danh mục", "Category")} </span>
                        <span className="uppercase text-[#EA580C]">{t(category.name)}</span>
                      </h2>

                      {categoryProducts.length === 0 ? (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                          <div
                            onClick={() => handleOpenEmptyCategory(category)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleOpenEmptyCategory(category);
                              }
                            }}
                            className="category-card-glow group cursor-pointer overflow-hidden rounded-2xl bg-white p-2.5 shadow-[0_2px_14px_rgba(15,23,42,0.06)]"
                          >
                            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-slate-900">
                              {category.image_url ? (
                                <img
                                  src={category.image_url}
                                  alt={category.name}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                              ) : (
                                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-red-950 p-3 text-center">
                                  <Package className="h-8 w-8 text-amber-400" />
                                  <span className="mt-1 line-clamp-1 text-xs font-black uppercase text-white/90">
                                    {category.name}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="px-1 pt-2.5 pb-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                                  <Package className="h-3 w-3 shrink-0" />
                                  <span>{t("Còn 0", "Left 0")}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                                  <ShoppingCart className="h-3 w-3 shrink-0" />
                                  <span>{t("Đã múc 0", "Sold 0")}</span>
                                </span>
                              </div>

                              <h3 className="mt-2 line-clamp-1 text-xs font-black uppercase text-slate-900 transition-colors group-hover:text-[#EA580C] sm:text-sm">
                                {t(category.name)}
                              </h3>

                              <p className="mt-2 text-xs font-semibold text-slate-400">
                                {t("Đang cập nhật sản phẩm...", "Updating products...")}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                          {categoryProducts.map((product) => {
                            const codeList = codeItemsByProductId[product.id] || [];
                            const availableCount = codeList.filter((i) => !i.isSold).length;
                            const soldFromRows = codeList.filter((i) => i.isSold).length;
                            const totalSold = Number(product.sold_count || 0) + soldFromRows;

                            const originalPrice =
                              product.original_price && product.original_price > product.price
                                ? product.original_price
                                : product.price * 2;
                            const discountPercent = product.discount_percent
                              ? product.discount_percent
                              : Math.max(
                                  5,
                                  Math.round(((originalPrice - product.price) / originalPrice) * 100)
                                );

                            const cardImage = product.image_url || category.image_url || null;

                            return (
                              <div
                                key={product.id}
                                onClick={() => handleOpenProductCodes(product.id)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleOpenProductCodes(product.id);
                                  }
                                }}
                                className="category-card-glow group cursor-pointer overflow-hidden rounded-2xl bg-white p-2.5 shadow-[0_2px_14px_rgba(15,23,42,0.06)]"
                              >
                                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-slate-900">
                                  {cardImage ? (
                                    <img
                                      src={cardImage}
                                      alt={product.name}
                                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-red-950 p-3 text-center">
                                      <Package className="h-8 w-8 text-amber-400" />
                                      <span className="mt-1 line-clamp-1 text-xs font-black uppercase text-white/90">
                                        {product.name}
                                      </span>
                                    </div>
                                  )}

                                  <span className="absolute left-2 top-2 rounded-full bg-gradient-to-r from-[#FF512F] to-[#F97316] px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-xs">
                                    -{discountPercent}%
                                  </span>
                                </div>

                                <div className="px-1 pt-2.5 pb-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                                      <Package className="h-3 w-3 shrink-0" />
                                      <span>
                                        {t("Còn", "Left")} {availableCount}
                                      </span>
                                    </span>

                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                                      <ShoppingCart className="h-3 w-3 shrink-0" />
                                      <span>
                                        {t("Đã múc", "Sold")} {totalSold.toLocaleString("en-US")}
                                      </span>
                                    </span>
                                  </div>

                                  <h3 className="mt-2 line-clamp-1 text-xs font-black uppercase text-slate-900 transition-colors group-hover:text-[#EA580C] sm:text-sm">
                                    {t(product.name)}
                                  </h3>

                                  <div className="mt-3 flex items-baseline gap-2">
                                    <span className="text-sm font-black text-[#DC2626] sm:text-base">
                                      {formatVndComma(product.price)}
                                    </span>
                                    <span className="text-xs font-semibold text-slate-400 line-through">
                                      {formatVndComma(originalPrice)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}

            {/* Khối Giao Dịch Gần Đây (RecentPurchases từ Index.tsx tham khảo) */}
            <section className="rounded-2xl bg-white p-5 shadow-2xs ring-1 ring-slate-200/70">
              <div className="mb-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="btn-orange-red flex h-7 w-7 items-center justify-center rounded-lg">
                    <ShoppingCart className="h-3.5 w-3.5" />
                  </span>
                  <h2 className="text-sm font-black uppercase tracking-wide text-slate-900 sm:text-base">
                    {t("GIAO DỊCH GẦN ĐÂY", "RECENT PURCHASES")}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-600">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-500" />
                  {t("Hoạt động 24/7", "Live 24/7")}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {recentFeed.slice(0, 4).map((order, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition hover:border-orange-200 hover:bg-white"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-slate-900">{order.buyer}</span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {order.timeLabel || t("Vừa xong", "Just now")}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-600">
                      {order.productName}
                    </p>
                    <p className="mt-1.5 text-xs font-black text-[#DC2626]">
                      {formatVndComma(order.amount)}
                    </p>
                  </div>
                ))}
              </div>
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
              className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-black px-2.5 py-0.5 text-xs font-extrabold text-white">
                    #{previewItem.code}
                  </span>
                  <h3 className="text-sm font-black uppercase text-slate-900">
                    {previewItem.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5">
                {previewItem.imageUrl && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                    <img
                      src={previewItem.imageUrl}
                      alt={previewItem.code}
                      className="max-h-72 w-full object-contain"
                    />
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800 ring-1 ring-slate-200/70">
                  <p className="mb-1 font-extrabold uppercase text-slate-500">
                    {t("Thông tin chi tiết tài khoản:", "Account Details:")}
                  </p>
                  <p className="whitespace-pre-line font-medium">
                    {previewItem.note || previewItem.title}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <div>
                    <span className="text-xs text-slate-500">{t("Giá mã số này:", "Price:")}</span>
                    <p className="text-xl font-black text-[#EA580C]">
                      {formatVndComma(previewItem.price)}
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
                    className="rounded-lg bg-gradient-to-r from-[#FF512F] to-[#F97316] px-5 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:opacity-95 disabled:opacity-45"
                  >
                    {previewItem.isSold
                      ? t("Đã bán", "Sold")
                      : t("Múc bằng ngay", "Buy Now")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}F
      </main>

      <Footer />
    </div>
  );
};

export default Index;
