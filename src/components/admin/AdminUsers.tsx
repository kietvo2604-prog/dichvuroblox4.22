import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Search, Mail } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Profile = {
  id: string;
  user_id: string;
  username?: string | null;
  email?: string | null;
  display_name: string | null;
  balance: number;
  created_at: string;
};

const AdminUsers = () => {
  const [users, setUsers] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchUsers = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("display_name", { ascending: true, nullsFirst: false });

    if (error) {
      toast({
        title: "Không tải được danh sách người dùng",
        description: error.message,
        variant: "destructive",
      });
    }
    setUsers((data as Profile[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const updateBalance = async (userId: string, amount: number) => {
    if (!Number.isInteger(amount) || amount === 0) {
      toast({
        title: "Số tiền không hợp lệ",
        description: "Hãy nhập số nguyên khác 0.",
        variant: "destructive",
      });
      return;
    }

    const { data, error } = await supabase.rpc("admin_adjust_balance", {
      p_user_id: userId,
      p_delta: amount,
      p_note: "Điều chỉnh số dư từ trang quản trị",
    });
    const result = data as { success?: boolean; error?: string } | null;
    if (error || !result?.success) {
      toast({
        title: "Không thể cập nhật số dư",
        description: error?.message || result?.error || "Vui lòng thử lại.",
        variant: "destructive",
      });
      return;
    }
    await fetchUsers();
  };

  const handleSendResetEmail = async (u: Profile) => {
    const emailInput = prompt(
      "Nhập email người dùng để gửi link đổi mật khẩu:",
      u.email || ""
    );
    const targetEmail = (emailInput || "").trim();
    if (!targetEmail) return;

    const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
      redirectTo: window.location.origin + "/dang-nhap",
    });
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "✅ Đã gửi link đổi mật khẩu!" });
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = users.filter((u) => {
    if (!q) return true;
    const displayName = (u.display_name || "").toLowerCase();
    const username = (u.username || "").toLowerCase();
    const email = (u.email || "").toLowerCase();
    return displayName.includes(q) || username.includes(q) || email.includes(q);
  });

  const formatVND = (n: number) => Number(n || 0).toLocaleString("vi-VN") + "đ";

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-lg sm:text-2xl font-bold text-primary neon-text">
          QUẢN LÝ NGƯỜI DÙNG
        </h1>
        <span className="text-xs sm:text-sm text-muted-foreground">
          Hiển thị {Math.min(filtered.length, 8)} / {filtered.length} người dùng (cuộn để xem thêm)
        </span>
      </div>

      <div className="relative w-full max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo username, email hoặc tên hiển thị..."
          className="w-full bg-muted border border-border rounded-lg py-2 pl-9 pr-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:neon-border transition-all text-sm"
        />
      </div>

      {/* Giao diện Mobile: khung cuộn gọn khoảng 7-8 thẻ tài khoản */}
      <div className="max-h-[620px] overflow-y-auto space-y-2.5 pr-1 sm:hidden">
        {loading ? (
          <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            Đang tải...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            Không tìm thấy người dùng phù hợp
          </div>
        ) : (
          filtered.map((u) => (
            <article key={u.id} className="rounded-xl border border-border bg-card p-3 neon-card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-foreground">
                    {u.display_name || u.username || "Người dùng"}
                  </h2>
                  {u.username && (
                    <p className="truncate text-[11px] font-mono text-primary">
                      @{u.username}
                    </p>
                  )}
                  {u.email && (
                    <p className="truncate text-[11px] text-muted-foreground">
                      {u.email}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    Tham gia {new Date(u.created_at).toLocaleDateString("vi-VN")}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-bold font-mono text-primary">
                  {formatVND(u.balance)}
                </p>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => {
                    const amt = prompt("Nhập số tiền cộng thêm:");
                    if (amt && !isNaN(Number(amt))) updateBalance(u.user_id, Number(amt));
                  }}
                  className="rounded-md px-2 py-1.5 text-[11px] font-semibold gradient-primary text-primary-foreground hover:opacity-90"
                >
                  + Cộng
                </button>
                <button
                  onClick={() => {
                    const amt = prompt("Nhập số tiền trừ:");
                    if (amt && !isNaN(Number(amt))) updateBalance(u.user_id, -Number(amt));
                  }}
                  className="rounded-md bg-destructive px-2 py-1.5 text-[11px] font-semibold text-destructive-foreground hover:opacity-90"
                >
                  - Trừ
                </button>
                <button
                  onClick={() => handleSendResetEmail(u)}
                  className="rounded-md border border-border bg-muted px-2 py-1.5 text-[11px] font-semibold text-foreground hover:bg-border"
                >
                  <Mail className="mr-1 inline size-3" />
                  Đổi MK
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Giao diện Desktop: khung cuộn cố định chiều cao hiển thị 8 dòng người dùng */}
      <div className="hidden rounded-xl border border-border bg-card neon-card sm:block overflow-hidden">
        <div className="max-h-[432px] overflow-y-auto overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur-sm border-b border-border">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Tài khoản</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Số dư</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Ngày tạo</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-muted-foreground">
                    Đang tải...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-muted-foreground">
                    Không tìm thấy người dùng phù hợp
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2 text-foreground">
                      <div className="font-medium leading-snug">
                        {u.display_name || u.username || "—"}
                      </div>
                      <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-2">
                        {u.username && <span className="font-mono text-primary">@{u.username}</span>}
                        {u.email && <span>{u.email}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-2 text-primary font-mono font-bold whitespace-nowrap">
                      {formatVND(u.balance)}
                    </td>
                    <td className="px-4 py-2 text-muted-foreground whitespace-nowrap">
                      {new Date(u.created_at).toLocaleDateString("vi-VN")}
                    </td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            const amt = prompt("Nhập số tiền cộng thêm:");
                            if (amt && !isNaN(Number(amt))) updateBalance(u.user_id, Number(amt));
                          }}
                          className="px-2.5 py-1 text-xs font-semibold gradient-primary text-primary-foreground rounded-md hover:opacity-90 transition-opacity"
                        >
                          + Cộng tiền
                        </button>
                        <button
                          onClick={() => {
                            const amt = prompt("Nhập số tiền trừ:");
                            if (amt && !isNaN(Number(amt))) updateBalance(u.user_id, -Number(amt));
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-destructive text-destructive-foreground rounded-md hover:opacity-90 transition-opacity"
                        >
                          - Trừ tiền
                        </button>
                        <button
                          onClick={() => handleSendResetEmail(u)}
                          className="px-2.5 py-1 text-xs font-semibold bg-muted text-foreground border border-border rounded-md hover:bg-border transition-colors"
                        >
                          <Mail className="w-3 h-3 inline mr-1" />
                          Đổi MK
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;
