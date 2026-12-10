import { useEffect, useMemo, useState } from "react";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useStorePrefs } from "@/contexts/StorePrefsContext";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, CreditCard, Landmark, Loader2 } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

const cardTypes = [
  { id: "viettel", name: "Viettel", serialLengths: [11, 14], codeLengths: [13, 15], serialHint: "11 hoặc 14 số", codeHint: "13 hoặc 15 số" },
  { id: "vinaphone", name: "Vinaphone", serialLengths: [14], codeLengths: [12, 14], serialHint: "14 số", codeHint: "12 hoặc 14 số" },
  { id: "mobifone", name: "Mobifone", serialLengths: [15], codeLengths: [12], serialHint: "15 số", codeHint: "12 số" },
  { id: "garena", name: "Garena", serialLengths: [9], codeLengths: [9], serialHint: "9 số", codeHint: "9 số" },
];

const denominations = [10000, 20000, 50000, 100000, 200000, 500000];

type TopupRequest = { id: string; amount: number; method: string; status: string; note: string | null; created_at: string };

const StatusBadge = ({ status }: { status: string }) => {
  const { t } = useStorePrefs();
  if (status === "approved") return <span className="text-primary font-bold">{t("Thành công", "Completed")}</span>;
  if (status === "rejected") return <span className="text-destructive font-bold">{t("Thất bại", "Failed")}</span>;
  return <span className="text-accent font-bold">{t("Chờ xử lý", "Pending")}</span>;
};

const HistoryTable = ({ rows, title }: { rows: TopupRequest[]; title: string }) => {
  const { formatPrice, t } = useStorePrefs();
  return (
    <section className="bg-card border border-border p-4 neon-card space-y-4">
      <h2 className="text-xl font-bold text-foreground">{t(title)}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/60 border-y border-border">
              <th className="px-3 py-3 text-left font-bold text-foreground">#</th>
              <th className="px-3 py-3 text-left font-bold text-foreground">{t("Nhà mạng / phương thức", "Telco / Method")}</th>
              <th className="px-3 py-3 text-left font-bold text-foreground">{t("Mệnh giá", "Denomination")}</th>
              <th className="px-3 py-3 text-left font-bold text-foreground">{t("Thực nhận", "Received")}</th>
              <th className="px-3 py-3 text-left font-bold text-foreground">{t("Trạng thái", "Status")}</th>
              <th className="px-3 py-3 text-left font-bold text-foreground">{t("Thời gian", "Time")}</th>
              <th className="px-3 py-3 text-left font-bold text-foreground">{t("Lý do", "Note")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-muted-foreground">
                  {t("Chưa có dữ liệu", "No data available in table")}
                </td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr key={row.id} className="border-b border-border hover:bg-muted/30">
                  <td className="px-3 py-3 text-foreground">{i + 1}</td>
                  <td className="px-3 py-3 text-foreground">{t(row.method)}</td>
                  <td className="px-3 py-3 text-yellow-500 font-semibold">{formatPrice(row.amount)}</td>
                  <td className="px-3 py-3 text-primary font-semibold">{row.status === "approved" ? formatPrice(row.amount) : "—"}</td>
                  <td className="px-3 py-3"><StatusBadge status={row.status} /></td>
                  <td className="px-3 py-3 text-muted-foreground text-xs">{new Date(row.created_at).toLocaleString("vi-VN")}</td>
                  <td className="px-3 py-3 text-muted-foreground max-w-[240px] truncate">{row.note || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const TopUp = () => {
  const isBankPage = useLocation().pathname.includes("nap-ngan-hang");
  const { user } = useAuth();
  const { formatPrice, t } = useStorePrefs();
  const { toast } = useToast();
  const [selectedCard, setSelectedCard] = useState("viettel");
  const [selectedDenom, setSelectedDenom] = useState(100000);
  const [serial, setSerial] = useState("");
  const [code, setCode] = useState("");
  const [copiedField, setCopiedField] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ serial?: string; code?: string }>({});
  const [transferCode, setTransferCode] = useState<string | null>(null);
  const [recentTopups, setRecentTopups] = useState<TopupRequest[]>([]);
  const [activeApi, setActiveApi] = useState("gachthefast");
  const currentCard = cardTypes.find((c) => c.id === selectedCard)!;

  const sepayContent = transferCode || "VAK000";
  const sepayQr = useMemo(
    () => `https://qr.sepay.vn/img?acc=0987672604&bank=MB&amount=&des=${encodeURIComponent(sepayContent)}`,
    [sepayContent]
  );

  useEffect(() => {
    supabase.from("shop_settings").select("value").eq("key", "charge_card_api").maybeSingle().then(({ data }) => setActiveApi(data?.value || "gachthefast"));
  }, []);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      const [profileRes, topupRes] = await Promise.all([
        supabase.from("profiles").select("transfer_code").eq("user_id", user.id).single(),
        supabase.from("topup_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10),
      ]);
      setTransferCode(profileRes.data?.transfer_code || null);
      setRecentTopups(topupRes.data || []);
    };
    fetchData();
  }, [user]);

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(""), 2000);
  };

  const validateCard = () => {
    const newErrors: { serial?: string; code?: string } = {};
    const serialDigits = serial.replace(/\D/g, "");
    const codeDigits = code.replace(/\D/g, "");
    if (!serialDigits) newErrors.serial = t("Vui lòng nhập số Seri", "Please enter Serial number");
    else if (!currentCard.serialLengths.includes(serialDigits.length)) {
      newErrors.serial = `${t("Số Seri", "Serial")} ${currentCard.name} ${t("phải có", "must have")} ${t(currentCard.serialHint)}`;
    }
    if (!codeDigits) newErrors.code = t("Vui lòng nhập mã thẻ", "Please enter card PIN");
    else if (!currentCard.codeLengths.includes(codeDigits.length)) {
      newErrors.code = `${t("Mã thẻ", "PIN")} ${currentCard.name} ${t("phải có", "must have")} ${t(currentCard.codeHint)}`;
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateCard()) return;
    if (!user) {
      toast({ title: t("Vui lòng đăng nhập", "Please sign in"), variant: "destructive" });
      return;
    }
    setSubmitting(true);
    const telcoMap: Record<string, string> = { viettel: "VIETTEL", vinaphone: "VINAPHONE", mobifone: "MOBIFONE", garena: "GARENA" };
    const { data: insertData, error: insertError } = await supabase
      .from("topup_requests")
      .insert({
        user_id: user.id,
        amount: selectedDenom,
        method: `Thẻ cào ${currentCard.name}`,
        note: `API: ${activeApi === "thesieure" ? "thesieure.com" : "muathetot.vn"} | Seri: ${serial} | Mã: ${code} | Mệnh giá: ${selectedDenom.toLocaleString("vi-VN")}đ`,
      })
      .select("id")
      .single();
    if (insertError || !insertData) {
      setSubmitting(false);
      toast({ title: t("Lỗi", "Error"), description: t("Không thể gửi yêu cầu.", "Could not submit request."), variant: "destructive" });
      return;
    }
    const { error: apiError } = await supabase.functions.invoke("charge-card", {
      body: { telco: telcoMap[selectedCard], code, serial, amount: selectedDenom, user_id: user.id, topup_request_id: insertData.id },
    });
    toast({
      title: apiError ? t("Đã gửi thẻ", "Card submitted") : t("Đã gửi thẻ cào", "Scratch card submitted"),
      description: t("Thẻ đang được xử lý tự động. Vui lòng chờ kết quả.", "Card is being processed automatically. Please wait."),
    });
    const { data: newTopups } = await supabase.from("topup_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10);
    setRecentTopups(newTopups || []);
    setSerial("");
    setCode("");
    setErrors({});
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <TopBar /><Header />
      <main className="container mx-auto px-4 py-6 space-y-6 max-w-none">
        {isBankPage ? (
          <>
            <section className="bg-card border border-primary p-6 neon-card space-y-5">
              <h1 className="text-xl font-bold text-foreground">- {t("LƯU Ý QUAN TRỌNG:", "IMPORTANT NOTES:")}</h1>
              <p className="text-sm font-bold text-foreground">
                ! +) {t("Ngân Hàng Bản Việt (Vietcapital Bank, Bv Bank) đều là 1 loại. Không quét nhầm QR, chỉ copy đúng thông tin.", "Vietcapital Bank (BVBank) is a single bank. Do not scan the wrong QR, copy exact details only.")}
              </p>
              <p className="text-sm font-bold text-foreground">
                !! +) {t("AE NẠP ZLP VUI LÒNG KHÔNG QUÉT MÃ QR, CHỈ ĐƯỢC COPY THÔNG TIN DÁN VÀO.", "For ZaloPay transfers, do not scan QR; copy and paste the transfer details only.")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("Min BANK là 2k, chuyển thấp hơn sẽ không được cộng. Nhập đúng số tài khoản, số tiền và nội dung chuyển khoản để hệ thống tự động xác nhận.", "Minimum bank transfer is 2,000 VND; lower amounts will not be credited. Enter exact account number, amount, and memo for automatic confirmation.")}
              </p>
            </section>
            <section className="bg-card border border-border neon-card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-card border-b border-border">
                    <th className="px-4 py-3 text-left">#</th>
                    <th className="px-4 py-3 text-left">{t("Số tiền nạp lớn hơn hoặc bằng", "Deposit amount greater than or equal to")}</th>
                    <th className="px-4 py-3 text-left">{t("Khuyến mãi thêm", "Bonus")}</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    [1000000, 15],
                    [100000, 10],
                    [50000, 6],
                    [10000, 5],
                  ].map((r, i) => (
                    <tr key={i} className="border-b border-border">
                      <td className="px-4 py-3">{i + 1}</td>
                      <td className="px-4 py-3 text-primary font-bold">{formatPrice(r[0])}</td>
                      <td className="px-4 py-3 text-destructive font-bold">{r[1]}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="bg-card border border-border p-6 neon-card space-y-5">
              <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                <Landmark className="w-5 h-5 text-primary" /> {t("Nạp tiền theo hoá đơn", "Invoice Top-Up")}
              </h2>
              <div className="flex flex-col items-center justify-center gap-6 max-w-md mx-auto">
                <div className="bg-background border-2 border-primary p-6 space-y-4 rounded-xl shadow-lg w-full text-center">
                  <div className="flex justify-center">
                    <img src={sepayQr} alt="QR SePay" className="w-48 h-48 bg-white object-contain rounded-xl p-2 shadow-md" />
                  </div>
                  <p className="font-bold text-xl text-primary">{t("SePay tự động", "SePay Auto")}</p>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">{t("Nội dung chuyển khoản", "Transfer memo")}</p>
                    <code className="block text-lg md:text-xl lg:text-2xl font-bold text-yellow-500 bg-muted px-3 py-1.5 rounded-lg inline-block mx-auto tracking-normal">
                      {sepayContent}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(sepayContent, "sepay")}
                      className="px-5 py-2.5 galaxy-button rounded-lg text-primary-foreground text-sm font-bold mt-3"
                    >
                      {copiedField === "sepay" ? t("Đã copy", "Copied") : t("Copy nội dung", "Copy memo")}
                    </button>
                  </div>
                  <div className="border-t border-border pt-4 mt-2 space-y-1">
                    <p className="font-bold text-foreground">
                      {t("Tên chủ tài khoản:", "Account holder:")} <span className="text-primary">VO ANH KIET</span>
                    </p>
                    <p className="font-bold text-foreground">
                      {t("Số tài khoản:", "Account number:")} <span className="text-primary">0987672604</span>
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {user && <HistoryTable rows={recentTopups.filter((row) => !row.method.includes("Thẻ cào"))} title="Lịch sử nạp ngân hàng" />}
          </>
        ) : (
          <>
            <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
              <section className="bg-card border border-border p-6 neon-card space-y-5">
                <div className="flex items-center justify-between">
                  <h1 className="text-xl font-bold text-foreground">{t("Nạp Thẻ", "Card Top-Up")}</h1>
                  <span className="text-xs border border-primary text-primary px-3 py-1 rounded-full">
                    {t("API đang hoạt động:", "Active API:")} {activeApi === "thesieure" ? "thesieure.com" : "muathetot.vn"}
                  </span>
                </div>
                <div className="grid sm:grid-cols-[160px_1fr] gap-3 items-center">
                  <label className="font-bold text-sm">{t("Loại thẻ", "Card type")}</label>
                  <select value={selectedCard} onChange={(e) => setSelectedCard(e.target.value)} className="bg-muted border border-border py-3 px-4 text-foreground rounded-md">
                    {cardTypes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="grid sm:grid-cols-[160px_1fr] gap-3 items-center">
                  <label className="font-bold text-sm">{t("Mệnh giá", "Denomination")}</label>
                  <select value={selectedDenom} onChange={(e) => setSelectedDenom(Number(e.target.value))} className="bg-muted border border-border py-3 px-4 text-foreground rounded-md">
                    {denominations.map((d) => <option key={d} value={d}>{formatPrice(d)}</option>)}
                  </select>
                </div>
                <div className="grid sm:grid-cols-[160px_1fr] gap-3 items-center">
                  <label className="font-bold text-sm">Serial</label>
                  <div>
                    <input
                      value={serial}
                      onChange={(e) => {
                        setSerial(e.target.value.replace(/\D/g, ""));
                        setErrors((p) => ({ ...p, serial: undefined }));
                      }}
                      placeholder={t("Nhập serial thẻ", "Enter card serial")}
                      className="w-full bg-muted border border-border py-3 px-4 rounded-md"
                    />
                    {errors.serial && <p className="text-xs text-destructive mt-1">{errors.serial}</p>}
                  </div>
                </div>
                <div className="grid sm:grid-cols-[160px_1fr] gap-3 items-center">
                  <label className="font-bold text-sm">Pin</label>
                  <div>
                    <input
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value.replace(/\D/g, ""));
                        setErrors((p) => ({ ...p, code: undefined }));
                      }}
                      placeholder={t("Nhập mã thẻ", "Enter card PIN")}
                      className="w-full bg-muted border border-border py-3 px-4 rounded-md"
                    />
                    {errors.code && <p className="text-xs text-destructive mt-1">{errors.code}</p>}
                  </div>
                </div>
                <div className="border border-primary rounded-md text-center py-2 text-sm">
                  {t("Số tiền thực nhận:", "Estimated received:")}{" "}
                  <span className="text-destructive font-bold">{formatPrice(selectedDenom * 0.8)}</span>
                </div>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="px-8 py-3 galaxy-button rounded-lg text-primary-foreground font-bold disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin inline" /> : <CreditCard className="w-4 h-4 inline mr-1" />}{" "}
                    {t("Nạp Thẻ", "Submit Card")}
                  </button>
                </div>
              </section>
              <section className="bg-card border border-border p-6 neon-card space-y-3">
                <h2 className="text-xl font-bold text-foreground">{t("Lưu Ý", "Notes")}</h2>
                {[
                  "KHÁCH HÀNG VUI LÒNG NHẬP ĐÚNG MÃ VÀ SERI THẺ",
                  "NHẬP SAI MỆNH GIÁ THẺ SẼ BỊ TRỪ 50% - 90% GIÁ TRỊ THẺ",
                  "THẺ ĐÚNG - TIỀN SẼ VÀO NGAY SAU VÀI GIÂY",
                  "NẾU THẺ CHỜ XỬ LÝ QUÁ LÂU HÃY LIÊN HỆ ADMIN",
                ].map((noteText) => (
                  <p key={noteText} className="text-sm font-bold text-foreground">
                    &minus; {t(noteText)}
                  </p>
                ))}
                <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-lg p-3">
                  <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                  <p className="text-xs text-destructive">
                    {t("Nhập sai mệnh giá sẽ không được hoàn tiền.", "Wrong denomination will not be refunded.")}
                  </p>
                </div>
              </section>
            </div>
            {user ? (
              <HistoryTable rows={recentTopups.filter((row) => row.method.includes("Thẻ cào"))} title="Lịch sử nạp thẻ" />
            ) : (
              <div className="text-center text-muted-foreground">
                {t("Vui lòng", "Please")}{" "}
                <Link to="/dang-nhap" className="text-primary font-bold">
                  {t("đăng nhập", "sign in")}
                </Link>{" "}
                {t("để nạp thẻ.", "to top up with a card.")}
              </div>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default TopUp;
