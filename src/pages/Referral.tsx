import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, Check, Users, Coins, Link2, Gift } from "lucide-react";
import { toast } from "sonner";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

type CommissionRow = {
  id: string;
  topup_amount: number;
  commission_rate: number;
  commission_amount: number;
  created_at: string;
};

const Referral = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [referralCode, setReferralCode] = useState<string>("");
  const [referredCount, setReferredCount] = useState<number>(0);
  const [commissions, setCommissions] = useState<CommissionRow[]>([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/dang-nhap", { replace: true });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;

    const loadReferralData = async () => {
      setFetching(true);

      const { data: profileData } = await supabase
        .from("profiles")
        .select("referral_code")
        .eq("user_id", user.id)
        .maybeSingle();

      setReferralCode((profileData as any)?.referral_code || "");

      const { count } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("referred_by", user.id);

      setReferredCount(count || 0);

      const { data: commData } = await supabase
        .from("referral_commissions")
        .select("id, topup_amount, commission_rate, commission_amount, created_at")
        .eq("referrer_user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30);

      setCommissions((commData as CommissionRow[]) || []);
      setFetching(false);
    };

    loadReferralData();
  }, [user]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://shopkietz.store";
  const inviteLink = referralCode ? `${origin}/dang-ky?ref=${referralCode}` : "";

  const handleCopy = async (text: string, type: "code" | "link") => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    if (type === "code") {
      setCopiedCode(true);
      toast.success("Đã sao chép mã giới thiệu 8 ký tự!");
      setTimeout(() => setCopiedCode(false), 1800);
    } else {
      setCopiedLink(true);
      toast.success("Đã sao chép link giới thiệu!");
      setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const totalEarned = commissions.reduce((sum, item) => sum + Number(item.commission_amount || 0), 0);
  const formatVND = (n: number) => Number(n || 0).toLocaleString("vi-VN") + "đ";

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <Header />

      <main className="container mx-auto px-4 py-8 max-w-4xl space-y-6">
        <div className="bg-card border border-border rounded-2xl p-6 neon-card space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl brand-gradient flex items-center justify-center text-white shadow-md">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-primary neon-text">
                GIỚI THIỆU NHẬN 8% HOA HỒNG
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Mỗi tài khoản có mã 8 ký tự riêng. Khi người đăng ký qua link của bạn nạp tiền, bạn nhận ngay <b>8%</b> giá trị nạp.
              </p>
            </div>
          </div>

          {fetching ? (
            <p className="text-sm text-muted-foreground py-4">Đang tải thông tin giới thiệu...</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-4 pt-2">
              {/* Mã 8 ký tự */}
              <div className="bg-muted/60 border border-border rounded-xl p-4 space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Mã giới thiệu (8 ký tự a-z, 1-9)
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-lg font-bold tracking-widest text-primary">
                    {referralCode || "Đang cấp..."}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(referralCode, "code")}
                    disabled={!referralCode}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCode ? "Đã chép" : "Copy mã"}
                  </button>
                </div>
              </div>

              {/* Link giới thiệu */}
              <div className="bg-muted/60 border border-border rounded-xl p-4 space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5 text-primary" /> Link đăng ký có gắn mã
                </span>
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inviteLink}
                    className="w-full bg-background border border-border rounded-lg px-3 py-1.5 text-xs font-mono text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(inviteLink, "link")}
                    disabled={!inviteLink}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg brand-gradient text-white text-xs font-semibold shrink-0 hover:opacity-90 disabled:opacity-50"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedLink ? "Đã chép" : "Copy link"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Thống kê */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Người đã đăng ký qua link</p>
              <p className="text-xl font-bold text-foreground">{referredCount} tài khoản</p>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Tổng hoa hồng 8% đã nhận</p>
              <p className="text-xl font-bold font-mono text-emerald-500">{formatVND(totalEarned)}</p>
            </div>
          </div>
        </div>

        {/* Lịch sử nhận 8% */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="font-bold text-foreground text-sm sm:text-base">
              Lịch sử chia 8% khi người giới thiệu nạp tiền
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="text-left px-4 py-3">Thời gian</th>
                  <th className="text-left px-4 py-3">Số tiền nạp</th>
                  <th className="text-left px-4 py-3">Tỷ lệ</th>
                  <th className="text-right px-4 py-3">Hoa hồng nhận</th>
                </tr>
              </thead>
              <tbody>
                {commissions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-8 text-muted-foreground text-xs">
                      Chưa có lượt nạp tiền nào từ người được giới thiệu.
                    </td>
                  </tr>
                ) : (
                  commissions.map((row) => (
                    <tr key={row.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(row.created_at).toLocaleString("vi-VN")}
                      </td>
                      <td className="px-4 py-3 font-mono text-foreground">{formatVND(row.topup_amount)}</td>
                      <td className="px-4 py-3 font-semibold text-primary">{row.commission_rate}%</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-500">
                        +{formatVND(row.commission_amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Referral;
