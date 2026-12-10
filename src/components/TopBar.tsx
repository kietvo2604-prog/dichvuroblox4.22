import { Shield, HelpCircle, Phone } from "lucide-react";
import { TopRightControls } from "@/components/TopRightControls";
import { useStorePrefs } from "@/contexts/StorePrefsContext";

const TopBar = () => {
  const { t } = useStorePrefs();

  const marqueeText = t(
    "ShopKietZ - Thiên đường ACC Roblox uy tín hàng đầu!",
    "ShopKietZ - Top trusted Roblox Account & Blox Fruits store!"
  );

  return (
    <div className="gradient-accent py-2 px-4 relative z-[100]">
      <div className="container mx-auto flex items-center justify-between gap-3 text-sm">
        <div className="flex-1 min-w-0 overflow-hidden">
          <p className="font-semibold tracking-wide text-accent-foreground whitespace-nowrap animate-marquee">
            {marqueeText} &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; {marqueeText}
          </p>
        </div>

        <div className="hidden md:flex items-center gap-5 text-accent-foreground shrink-0 ml-2">
          <a href="/chinh-sach-bao-hanh" className="flex items-center gap-1 hover:underline">
            <Shield className="w-3.5 h-3.5" /> {t("Chính sách", "Policies")}
          </a>
          <a href="/faq" className="flex items-center gap-1 hover:underline">
            <HelpCircle className="w-3.5 h-3.5" /> {t("FAQ", "FAQ")}
          </a>
          <a
            href="https://discord.gg/shopkietz"
            target="_blank"
            rel="noopener"
            className="flex items-center gap-1 hover:underline"
          >
            <Phone className="w-3.5 h-3.5" /> {t("Liên hệ", "Contact")}
          </a>
        </div>

        <div className="shrink-0">
          <TopRightControls />
        </div>
      </div>
    </div>
  );
};

export default TopBar;
