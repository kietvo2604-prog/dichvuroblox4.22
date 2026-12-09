import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-api-key, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      console.error("Invalid JSON body received");
      return new Response(
        JSON.stringify({ error: "Invalid JSON body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("SePay callback payload:", JSON.stringify(rawBody));

    const webhookSecret = Deno.env.get("TOPUP_WEBHOOK_SECRET") || Deno.env.get("SEPAY_WEBHOOK_SECRET");
    const authHeader = req.headers.get("authorization") || "";
    const bearerToken = authHeader.toLowerCase().startsWith("apikey ")
      ? authHeader.slice(7).trim()
      : authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const headerApiKey = (req.headers.get("x-api-key") || "").trim();
    const providedSecret = String(rawBody.secret_key || bearerToken || headerApiKey || "").trim();

    if (webhookSecret && providedSecret !== webhookSecret) {
      console.error("Unauthorized SePay webhook attempt");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const transferType = String(rawBody.transferType || rawBody.transfer_type || "in").toLowerCase();
    if (transferType === "out") {
      return new Response(
        JSON.stringify({ success: true, ignored: true, reason: "Outgoing transfer ignored" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const transferContent = String(
      rawBody.content ?? rawBody.transfer_content ?? rawBody.description ?? ""
    ).trim();
    const rawAmount = rawBody.transferAmount ?? rawBody.transfer_amount ?? rawBody.amount ?? 0;
    const amount = Number(rawAmount);
    const sepayTxId = String(rawBody.id ?? rawBody.referenceCode ?? rawBody.code ?? "").trim();

    if (!transferContent || !Number.isFinite(amount) || amount <= 0) {
      console.error("Missing or invalid transferContent/amount:", { transferContent, rawAmount });
      return new Response(
        JSON.stringify({
          error: "Missing or invalid fields. Required transfer content and amount > 0",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Tách mã NAP KZ + 4 số bất kỳ (hỗ trợ có hoặc không có khoảng trắng/ký tự giữa NAP, KZ và 4 số)
    const normalizedText = transferContent.toUpperCase().replace(/[^A-Z0-9]/g, " ");
    const match = normalizedText.match(/\bNAP\s*KZ\s*([0-9]{4})\b/);
    if (!match) {
      console.error("No valid NAP KZxxxx code found in:", transferContent);
      return new Response(
        JSON.stringify({
          error: "No valid NAP KZ code found in transfer content",
          transfer_content: transferContent,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const fourDigits = match[1];
    const canonicalCodeWithSpace = `NAP KZ${fourDigits}`;
    const canonicalCodeCompact = `NAPKZ${fourDigits}`;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    if (sepayTxId) {
      const { data: existingTx } = await supabase
        .from("topup_requests")
        .select("id")
        .ilike("note", `%SePayID: ${sepayTxId}%`)
        .limit(1);

      if (existingTx && existingTx.length > 0) {
        return new Response(
          JSON.stringify({ success: true, duplicate: true, message: "Transaction already processed" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Tìm profile theo transfer_code dạng "NAP KZ1234" hoặc "NAPKZ1234"
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("user_id, balance, display_name, transfer_code")
      .in("transfer_code", [canonicalCodeWithSpace, canonicalCodeCompact])
      .limit(1);

    let profile = profiles?.[0];

    // Dự phòng nếu trong DB lưu chữ thường hoặc có khoảng trắng khác
    if (!profile && !profileError) {
      const { data: fallbackProfiles } = await supabase
        .from("profiles")
        .select("user_id, balance, display_name, transfer_code")
        .ilike("transfer_code", `%KZ%${fourDigits}%`)
        .limit(1);
      profile = fallbackProfiles?.[0];
    }

    if (!profile) {
      console.error("No user found with transfer code:", canonicalCodeWithSpace);
      return new Response(
        JSON.stringify({ error: "No user found with transfer code: " + canonicalCodeWithSpace }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const creditAmount = Math.round(amount);
    const noteText = sepayTxId
      ? `SePayID: ${sepayTxId} | Mã: ${canonicalCodeWithSpace} | Nội dung: ${transferContent} | Số tiền: ${creditAmount.toLocaleString("vi-VN")}đ`
      : `Mã: ${canonicalCodeWithSpace} | Nội dung: ${transferContent} | Số tiền: ${creditAmount.toLocaleString("vi-VN")}đ`;

    const { data: insertedTopup, error: insertError } = await supabase
      .from("topup_requests")
      .insert({
        user_id: profile.user_id,
        amount: creditAmount,
        method: "SePay tự động",
        status: "approved",
        note: noteText,
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("Insert topup error:", insertError);
      return new Response(
        JSON.stringify({ error: "Failed to create topup record" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const newBalance = Number(profile.balance || 0) + creditAmount;
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ balance: newBalance })
      .eq("user_id", profile.user_id);

    if (updateError) {
      console.error("Update balance error:", updateError);
      return new Response(
        JSON.stringify({ error: "Failed to update balance" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Tự động chia 8% giá trị nạp cho người giới thiệu (nếu tài khoản này có referred_by)
    const { data: commissionEarned, error: commissionError } = await supabase.rpc(
      "reward_referral_commission",
      {
        p_referred_user_id: profile.user_id,
        p_topup_amount: creditAmount,
        p_topup_id: insertedTopup?.id ?? null,
      }
    );

    if (commissionError) {
      console.error("Referral commission error:", commissionError);
    } else if (Number(commissionEarned || 0) > 0) {
      console.log(`🎁 Đã chia 8% hoa hồng (${commissionEarned}đ) cho người giới thiệu của ${profile.display_name}`);
    }

    console.log(`✅ SePay nạp thành công: ${canonicalCodeWithSpace} → ${profile.display_name} → +${creditAmount}đ`);

    return new Response(
      JSON.stringify({
        success: true,
        transfer_code: canonicalCodeWithSpace,
        user: profile.display_name,
        amount: creditAmount,
        new_balance: newBalance,
        referral_commission: Number(commissionEarned || 0),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("bank-callback error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
