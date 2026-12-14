import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Bell, X, ChevronRight, MessageCircle, Sparkles } from "lucide-react";

interface ShopSettingRow {
  key: string;
  value: string | null;
}

const DISCORD_URL = "https://discord.gg/DichVuRoblox4";
const ZALO_URL = "https://zalo.me/0987672604";
const MESSENGER_URL = "https://m.me/dichvuroblox4";

const WelcomePopup = () => {
  const location = useLocation();
  const isHomePage = location.pathname === "/";

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("THÔNG BÁO");
  const [supportNote, setSupportNote] = useState(
    "Lỗi nick, sai mật khẩu, nạp tiền chưa vào... bấm vào 1 trong 3 kênh bên dưới để nhắn cho shop. Hỗ trợ 24/7."
  );
  const [version, setVersion] = useState("1");

  useEffect(() => {
    if (!isHomePage) {
      setOpen(false);
      return;
    }

    let active = true;

    const loadPopup = async () => {
      try {
        const { data, error } = await supabase
          .from("shop_settings")
          .select("key, value")
          .in("key", [
            "welcome_popup_enabled",
            "welcome_popup_title",
            "welcome_popup_content",
            "welcome_popup_version",
          ]);

        if (error || !active) return;

        const map: Record<string, string> = {};
        ((data as ShopSettingRow[] | null) || []).forEach((item) => {
          if (item?.key) {
            map[item.key] = item.value ?? "";
          }
        });

        const isEnabled =
          map["welcome_popup_enabled"] === "true" ||
          map["welcome_popup_enabled"] === "1";

        if (!isEnabled) return;

        const currentVersion =
          (map["welcome_popup_version"] || "1").trim() || "1";
        const dismissedVersion = localStorage.getItem("welcome_popup_dismissed");

        if (dismissedVersion === currentVersion) return;

        const customTitle = (map["welcome_popup_title"] || "").trim();
        const customContent = (map["welcome_popup_content"] || "").trim();

        setTitle(customTitle ? customTitle.toUpperCase() : "THÔNG BÁO");
        if (customContent) {
          setSupportNote(customContent);
        }
        setVersion(currentVersion);
        setOpen(true);
      } catch (err) {
        console.error("Lỗi tải WelcomePopup:", err);
      }
    };

    loadPopup();

    return () => {
      active = false;
    };
  }, [isHomePage]);

  if (!isHomePage || !open) return null;

  const close = () => setOpen(false);

  const dismissPopup = () => {
    localStorage.setItem("welcome_popup_dismissed", version || "1");
    setOpen(false);
  };

  const handleOpenFreeBag = () => {
    setOpen(false);
    const target =
      document.getElementById("categories-section") ||
      document.querySelector("main");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      onClick={close}
    >
      <div
        className="w-full max-w-[600px] rounded-2xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header modal */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-rose-500 fill-rose-500" />
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wide text-slate-800 dark:text-slate-100">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Đóng thông báo"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nội dung chính */}
        <div className="p-4 sm:p-5 space-y-3.5">
          {/* Banner Túi mù 0đ */}
          <div className="rounded-xl bg-gradient-to-r from-[#F97316] via-[#EA580C] to-[#E11D48] p-4 text-white flex items-center justify-between gap-3 shadow-sm">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                <span>MIỄN PHÍ</span>
              </span>
              <h4 className="text-base sm:text-lg font-black uppercase tracking-tight leading-tight">
                TÚI MÙ 0Đ
              </h4>
              <p className="text-xs text-white/90 font-medium">
                Thử vận may nhận nick ngay!
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenFreeBag}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-white px-3.5 py-2 text-xs font-extrabold text-[#EA580C] hover:bg-orange-50 transition-colors shadow-xs cursor-pointer"
            >
              <span>Mở ngay</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Khung lưu ý hỗ trợ */}
          <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 px-4 py-3 space-y-1">
            <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <span>💬</span>
              <span>Cần hỗ trợ? Nhắn shop tại đây</span>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {supportNote}
            </p>
          </div>

          {/* 3 thẻ kênh liên hệ: Discord - Zalo - Messenger */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5 flex flex-col items-center text-center justify-between gap-2.5 hover:border-[#5865F2]/60 hover:shadow-sm transition-all"
            >
              <div className="w-9 h-9 rounded-lg bg-[#5865F2] text-white flex items-center justify-center shadow-xs">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  Discord
                </p>
                <p className="text-[11px] text-slate-400">Nhóm hỗ trợ</p>
              </div>
              <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#EEF0FF] dark:bg-[#5865F2]/20 px-3 py-1 text-[11px] font-bold text-[#5865F2] dark:text-[#A5AEFF]">
                <span>Vào nhóm</span>
                <ChevronRight className="w-3 h-3" />
              </span>
            </a>

            <a
              href={ZALO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5 flex flex-col items-center text-center justify-between gap-2.5 hover:border-[#0068FF]/60 hover:shadow-sm transition-all"
            >
              <div className="w-9 h-9 rounded-lg bg-[#0068FF] text-white font-black text-[11px] flex items-center justify-center shadow-xs">
                Zalo
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  Zalo
                </p>
                <p className="text-[11px] text-slate-400">Nhóm hỗ trợ</p>
              </div>
              <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#EBF3FF] dark:bg-[#0068FF]/20 px-3 py-1 text-[11px] font-bold text-[#0068FF] dark:text-[#7FB2FF]">
                <span>Vào nhóm</span>
                <ChevronRight className="w-3 h-3" />
              </span>
            </a>

            <a
              href={MESSENGER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5 flex flex-col items-center text-center justify-between gap-2.5 hover:border-[#0084FF]/60 hover:shadow-sm transition-all"
            >
              <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-[#006AFF] to-[#00B2FF] text-white flex items-center justify-center shadow-xs">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  Messenger
                </p>
                <p className="text-[11px] text-slate-400">Nhắn fanpage</p>
              </div>
              <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#E8F4FF] dark:bg-[#0084FF]/20 px-3 py-1 text-[11px] font-bold text-[#0084FF] dark:text-[#7CC2FF]">
                <span>Nhắn ngay</span>
                <ChevronRight className="w-3 h-3" />
              </span>
            </a>
          </div>
        </div>

        {/* Footer modal */}
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
          <button
            type="button"
            onClick={dismissPopup}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Tắt thông báo
          </button>
        </div>
      </div>
    </div>
  );
};

export default WelcomePopup;
