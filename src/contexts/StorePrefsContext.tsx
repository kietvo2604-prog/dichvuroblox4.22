import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export type LangCode = "vi" | "en";
export type CurrencyCode = "VND" | "USD";

export const USD_RATE = 25000;

type StorePrefsContextType = {
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
  formatPrice: (vndAmount: number) => string;
  convertAmount: (vndAmount: number) => number;
  t: (viText: string, enText?: string) => string;
};

const PHRASE_MAP: Record<string, string> = {
  "Chính sách": "Policies",
  "FAQ": "FAQ",
  "Liên hệ": "Contact",
  "Trang chủ": "Home",
  "Sản phẩm": "Products",
  "Nạp tiền": "Top Up",
  "Đơn hàng": "Orders",
  "Blogs": "Blogs",
  "Quy định": "Rules",
  "Tìm kiếm sản phẩm...": "Search products...",
  "Tất cả": "All",
  "Cày thuê blox fruit": "Blox Fruits Boosting",
  "Order acc theo yêu cầu( đợi)": "Custom Account Order (Queue)",
  "Kho hàng:": "In stock:",
  "Hết hàng": "Out of stock",
  "Chi tiết": "Details",
  "Hết": "Sold Out",
  "Mua ngay": "Buy Now",
  "Đăng nhập": "Sign In",
  "Đăng ký": "Sign Up",
  "Đăng xuất": "Sign Out",
  "Giới thiệu": "Referrals",
  "Nạp thẻ": "Card Top-Up",
  "Nạp ngân hàng": "Bank Top-Up",
  "Lịch sử nạp thẻ": "Card History",
  "Lịch sử nạp ngân hàng": "Bank History",
  "Số dư": "Balance",
  "Mệnh giá": "Denomination",
  "Thực nhận": "Received",
  "Trạng thái": "Status",
  "Thời gian": "Time",
  "Lý do": "Note",
  "Thành công": "Completed",
  "Thất bại": "Failed",
  "Chờ xử lý": "Pending",
  "Vui lòng đăng nhập": "Please sign in",
  "ĐỌC CHÍNH SÁCH TRƯỚC KHI MUA HÀNG.": "READ POLICIES BEFORE PURCHASING.",
  "HỖ TRỢ KHÁCH HÀNG:": "CUSTOMER SUPPORT:",
};

function translateTextToEnglish(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return text;
  if (PHRASE_MAP[trimmed]) {
    return text.replace(trimmed, PHRASE_MAP[trimmed]);
  }
  let result = text;
  const entries = Object.entries(PHRASE_MAP).sort((a, b) => b[0].length - a[0].length);
  for (const [vi, en] of entries) {
    if (result.includes(vi)) {
      result = result.split(vi).join(en);
    }
  }
  return result;
}

const StorePrefsContext = createContext<StorePrefsContextType | null>(null);

export const StorePrefsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LangCode>(() => {
    const saved = localStorage.getItem("DichVuRoblox4_lang");
    return saved === "en" ? "en" : "vi";
  });

  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    const saved = localStorage.getItem("DichVuRoblox4_currency");
    return saved === "USD" ? "USD" : "VND";
  });

  const setLang = (next: LangCode) => {
    setLangState(next);
    localStorage.setItem("DichVuRoblox4_lang", next);
  };

  const setCurrency = (next: CurrencyCode) => {
    setCurrencyState(next);
    localStorage.setItem("DichVuRoblox4_currency", next);
  };

  const convertAmount = (vndAmount: number) => {
    const safe = Number(vndAmount || 0);
    if (currency === "USD") {
      return Number((safe / USD_RATE).toFixed(2));
    }
    return Math.round(safe);
  };

  const formatPrice = (vndAmount: number) => {
    const safe = Number(vndAmount || 0);
    if (currency === "USD") {
      const usd = safe / USD_RATE;
      return `$${usd.toLocaleString("en-US", {
        minimumFractionDigits: usd % 1 === 0 ? 2 : 2,
        maximumFractionDigits: 2,
      })}`;
    }
    return `${Math.round(safe).toLocaleString("vi-VN")}đ`;
  };

  const t = (viText: string, enText?: string) => {
    if (lang === "en") {
      return enText || translateTextToEnglish(viText);
    }
    return viText;
  };

  // Tự động dịch các text node trên trang khi chuyển sang English
  useEffect(() => {
    if (lang !== "en") return;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      const textNode = current as Text;
      const parentTag = textNode.parentElement?.tagName;
      if (
        parentTag &&
        !["SCRIPT", "STYLE", "CODE", "PRE", "INPUT", "TEXTAREA"].includes(parentTag) &&
        textNode.nodeValue &&
        textNode.nodeValue.trim().length > 0
      ) {
        nodes.push(textNode);
      }
      current = walker.nextNode();
    }

    for (const node of nodes) {
      const original = node.nodeValue || "";
      const translated = translateTextToEnglish(original);
      if (translated !== original) {
        node.nodeValue = translated;
      }
    }
  }, [lang, currency]);

  const value = useMemo(
    () => ({ lang, setLang, currency, setCurrency, formatPrice, convertAmount, t }),
    [lang, currency]
  );

  return <StorePrefsContext.Provider value={value}>{children}</StorePrefsContext.Provider>;
};

export const useStorePrefs = () => {
  const ctx = useContext(StorePrefsContext);
  if (!ctx) {
    throw new Error("useStorePrefs must be used within StorePrefsProvider");
  }
  return ctx;
};
