import { Coins } from "lucide-react";
import kietzImg from "@/assets/kietz-badge.png";

const KietzBadge = () => {
  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col items-end gap-2">
      <a
        href="/robux-auto"
        className="flex items-center gap-2 rounded-full border border-primary/50 bg-card px-4 py-2 text-xs font-bold text-primary shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-[0_0_18px_hsl(var(--primary)/0.35)]"
        title="Mua Robux tự động"
      >
        <Coins aria-hidden="true" className="h-4 w-4" />
        ROBUX auto
      </a>
      <a
        href="https://zalo.me/0987672604"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 rounded-full border border-primary/40 bg-card py-1.5 pl-1.5 pr-3 shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-[0_0_20px_hsl(var(--primary)/0.5)] group"
        title="Kietz Depzai"
      >
        <img
          src={kietzImg}
          alt="Kietz Depzai"
          className="h-7 w-7 rounded-full border border-primary/50 object-cover"
        />
        <span className="text-xs font-display font-bold text-primary group-hover:neon-text">
          Kietz Depzai
        </span>
      </a>
    </div>
  );
};

export default KietzBadge;
