import { Link, useLocation } from "react-router-dom";
import { ShoppingCart, Rocket, Wallet, TrendingUp, type LucideIcon } from "lucide-react";

export type HistoryTabKey = "orders" | "boosting" | "deposits" | "balance";

type HistoryTabItem = {
  key: HistoryTabKey;
  to: string;
  matchPaths?: string[];
  label: string;
  subtitle: string;
  icon: LucideIcon;
  iconWrap: string;
};

const TABS: HistoryTabItem[] = [
  {
    key: "orders",
    to: "/lich-su-mua",
    matchPaths: ["/lich-su-mua", "/don-hang"],
    label: "Mua hàng",
    subtitle: "Tài khoản đã mua",
    icon: ShoppingCart,
    iconWrap: "bg-rose-100 text-rose-600",
  },
  {
    key: "boosting",
    to: "/lich-su-cay-thue",
    label: "Cày thuê",
    subtitle: "Tiến độ đơn cày",
    icon: Rocket,
    iconWrap: "bg-violet-100 text-violet-600",
  },
  {
    key: "deposits",
    to: "/lich-su-nap",
    label: "Nạp tiền",
    subtitle: "Thẻ cào & Chuyển khoản",
    icon: Wallet,
    iconWrap: "bg-emerald-100 text-emerald-600",
  },
  {
    key: "balance",
    to: "/bien-dong-so-du",
    label: "Biến động số dư",
    subtitle: "Chi tiết cộng / trừ tiền",
    icon: TrendingUp,
    iconWrap: "bg-amber-100 text-amber-600",
  },
];

type HistoryTabsProps = {
  counts?: Partial<Record<HistoryTabKey, number>>;
};

/** Thanh tab dùng chung cho các trang lịch sử — đồng bộ giao diện sáng Cam - Đỏ */
const HistoryTabs = ({ counts }: HistoryTabsProps) => {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Danh mục lịch sử"
      className="mb-6 grid grid-cols-2 gap-2.5 rounded-2xl bg-white p-2.5 shadow-[0_2px_14px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/70 lg:grid-cols-4"
    >
      {TABS.map((tab) => {
        const paths = tab.matchPaths ?? [tab.to];
        const active = paths.some((p) => pathname.startsWith(p));
        const count = counts?.[tab.key];

        return (
          <Link
            key={tab.to}
            to={tab.to}
            aria-current={active ? "page" : undefined}
            className={`group relative flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-all duration-200 ${
              active
                ? "border-transparent bg-gradient-to-r from-[#FF512F] to-[#F97316] text-white shadow-[0_6px_18px_rgba(249,115,22,0.32)]"
                : "border-slate-100 bg-slate-50/60 text-slate-800 hover:-translate-y-0.5 hover:border-orange-300 hover:bg-white hover:shadow-sm"
            }`}
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
                active ? "bg-white/20 text-white backdrop-blur-xs" : tab.iconWrap
              }`}
            >
              <tab.icon className="h-5 w-5" />
            </span>

            <div className="min-w-0 flex-1 text-left">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-black uppercase tracking-wide sm:text-sm">
                  {tab.label}
                </span>
                {typeof count === "number" && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      active
                        ? "bg-white/25 text-white"
                        : "bg-orange-100 text-[#EA580C]"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </div>
              <p
                className={`mt-0.5 hidden truncate text-[11px] font-medium sm:block ${
                  active ? "text-white/85" : "text-slate-500"
                }`}
              >
                {tab.subtitle}
              </p>
            </div>
          </Link>
        );
      })}
    </nav>
  );
};

export default HistoryTabs;
