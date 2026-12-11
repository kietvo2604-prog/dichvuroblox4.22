import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, DollarSign, Globe, Moon, Sun } from "lucide-react";
import { useStorePrefs } from "@/contexts/StorePrefsContext";

type OpenMenu = "lang" | "currency" | "theme" | null;

export const TopRightControls: React.FC = () => {
  const { lang, setLang, currency, setCurrency } = useStorePrefs();
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem("DichVuRoblox4_theme");
    if (saved) return saved === "dark";
    return document.documentElement.classList.contains("dark");
  });

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    root.classList.toggle("light", !isDark);
    localStorage.setItem("DichVuRoblox4_theme", isDark ? "dark" : "light");
    window.dispatchEvent(
      new CustomEvent("shop-theme-change", { detail: isDark ? "dark" : "light" })
    );
  }, [isDark]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const toggleMenu = (menu: OpenMenu) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  return (
    <div
      ref={containerRef}
      onMouseLeave={() => setOpenMenu(null)}
      className="flex items-center gap-2.5 z-[999]"
    >
      {/* 1. Nút Ngôn ngữ: Vietnamese / English */}
      <div className="relative" onMouseEnter={() => setOpenMenu("lang")}>
        <button
          type="button"
          onClick={() => toggleMenu("lang")}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs md:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-500 border-2 border-emerald-300 shadow-[0_0_14px_rgba(34,197,94,0.65)] transition-all cursor-pointer"
        >
          <Globe className="w-4 h-4 shrink-0 text-emerald-100" />
          <span>{lang === "vi" ? "Vietnamese" : "English"}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${openMenu === "lang" ? "rotate-180" : ""}`}
          />
        </button>

        {openMenu === "lang" && (
          <div className="absolute right-0 top-full pt-1.5 w-44 z-[9999]">
            <div className="rounded-xl bg-card border-2 border-emerald-400 shadow-[0_10px_28px_rgba(0,0,0,0.45)] p-1.5">
              <button
                type="button"
                onClick={() => {
                  setLang("vi");
                  setOpenMenu(null);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs md:text-sm font-semibold text-left transition ${
                  lang === "vi"
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/50"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span>Vietnamese</span>
                <span className="text-[11px] opacity-75">VI</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLang("en");
                  setOpenMenu(null);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs md:text-sm font-semibold text-left mt-1 transition ${
                  lang === "en"
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/50"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span>English</span>
                <span className="text-[11px] opacity-75">EN</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Nút Tiền tệ: VND / USD (1 USD = 25,000 VND) */}
      <div className="relative" onMouseEnter={() => setOpenMenu("currency")}>
        <button
          type="button"
          onClick={() => toggleMenu("currency")}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs md:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-500 border-2 border-emerald-300 shadow-[0_0_14px_rgba(34,197,94,0.65)] transition-all cursor-pointer"
        >
          <DollarSign className="w-4 h-4 shrink-0 text-emerald-100" />
          <span>{currency}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${openMenu === "currency" ? "rotate-180" : ""}`}
          />
        </button>

        {openMenu === "currency" && (
          <div className="absolute right-0 top-full pt-1.5 w-52 z-[9999]">
            <div className="rounded-xl bg-card border-2 border-emerald-400 shadow-[0_10px_28px_rgba(0,0,0,0.45)] p-1.5">
              <button
                type="button"
                onClick={() => {
                  setCurrency("VND");
                  setOpenMenu(null);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs md:text-sm font-semibold text-left transition ${
                  currency === "VND"
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/50"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span>VND (₫)</span>
                <span className="text-[11px] opacity-80">Mặc định</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrency("USD");
                  setOpenMenu(null);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs md:text-sm font-semibold text-left mt-1 transition ${
                  currency === "USD"
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/50"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span>USD ($)</span>
                <span className="text-[11px] text-emerald-300 font-bold">25k = $1</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Nút Sáng / Tối: Dropdown chọn Tối hoặc Sáng */}
      <div className="relative" onMouseEnter={() => setOpenMenu("theme")}>
        <button
          type="button"
          onClick={() => toggleMenu("theme")}
          aria-label="Chế độ sáng tối"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs md:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-500 border-2 border-emerald-300 shadow-[0_0_14px_rgba(34,197,94,0.65)] transition-all cursor-pointer"
        >
          {isDark ? (
            <Moon className="w-4 h-4 shrink-0 text-emerald-100" />
          ) : (
            <Sun className="w-4 h-4 shrink-0 text-yellow-200" />
          )}
          <span className="hidden sm:inline">{isDark ? "Dark" : "Light"}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${openMenu === "theme" ? "rotate-180" : ""}`}
          />
        </button>

        {openMenu === "theme" && (
          <div className="absolute right-0 top-full pt-1.5 w-44 z-[9999]">
            <div className="rounded-xl bg-card border-2 border-emerald-400 shadow-[0_10px_28px_rgba(0,0,0,0.45)] p-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsDark(true);
                  setOpenMenu(null);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs md:text-sm font-semibold text-left transition ${
                  isDark
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/50"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Moon className="w-4 h-4" />
                  Chế độ tối
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsDark(false);
                  setOpenMenu(null);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs md:text-sm font-semibold text-left mt-1 transition ${
                  !isDark
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/50"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Sun className="w-4 h-4" />
                  Chế độ sáng
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TopRightControls;
