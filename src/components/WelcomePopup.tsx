import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Bell, X, EyeOff, MessageCircle } from "lucide-react";

interface ShopSettingRow {
  key: string;
  value: string | null;
}

const WelcomePopup = () => {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("Thông báo");
  const [content, setContent] = useState("");
  const [version, setVersion] = useState("1");

  useEffect(() => {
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
        const popupContent = (map["welcome_popup_content"] || "").trim();

        if (!isEnabled || !popupContent) return;

        const currentVersion = (map["welcome_popup_version"] || "1").trim() || "1";
        const dismissedVersion = localStorage.getItem("welcome_popup_dismissed");

        if (dismissedVersion === currentVersion) return;

        setTitle((map["welcome_popup_title"] || "").trim() || "Thông báo");
        setContent(popupContent);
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
  }, []);

  if (!open) return null;

  const close = () => setOpen(false);

  const dontShow = () => {
    localStorage.setItem("welcome_popup_dismissed", version || "1");
    setOpen(false);
  };

  return (
    <div
      className="welcome-popup-overlay fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={close}
    >
      <div
        className="welcome-popup bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="welcome-popup__header flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base sm:text-lg font-black flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#EA580C]" />
            <span>{title}</span>
          </h3>
          <button
            type="button"
            onClick={close}
            aria-label="Đóng thông báo"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          className="px-5 py-4 text-sm leading-relaxed max-h-[60vh] overflow-y-auto"
          dangerouslySetInnerHTML={{
            __html: content.replace(/\n/g, "<br/>"),
          }}
        />

        <div className="grid grid-cols-2 gap-2.5 px-5 pb-4">
          <a
            href="https://discord.gg/DichVuRoblox4"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-3 py-2.5 text-sm font-bold text-white hover:opacity-90 transition-opacity"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Discord</span>
          </a>
          <a
            href="https://zalo.me/0987672604"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-[#0068FF] px-3 py-2.5 text-sm font-bold text-white hover:opacity-90 transition-opacity"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Zalo</span>
          </a>
        </div>

        <div className="flex flex-wrap justify-end gap-2 px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={dontShow}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white text-sm font-bold hover:opacity-95 transition-opacity cursor-pointer"
          >
            <EyeOff className="w-4 h-4" />
            <span>Không hiển thị lại</span>
          </button>
          <button
            type="button"
            onClick={close}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-sm font-bold hover:opacity-95 transition-opacity cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Đóng</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default WelcomePopup;
