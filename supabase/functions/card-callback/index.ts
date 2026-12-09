import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const DEFAULT_MUATHETOT_KEY = "3193627e181a2bd073284292c910cd29";

function md5Hex(input: string): string {
  function rotl(x: number, n: number): number {
    return (x << n) | (x >>> (32 - n));
  }

  function add(x: number, y: number): number {
    const lsw = (x & 0xffff) + (y & 0xffff);
    const msw = (x >>> 16) + (y >>> 16) + (lsw >>> 16);
    return (msw << 16) | (lsw & 0xffff);
  }

  function cmn(q: number, a: number, b: number, x: number, s: number, t: number): number {
    return add(rotl(add(add(a, q), add(x, t)), s), b);
  }

  function ff(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
    return cmn((b & c) | (~b & d), a, b, x, s, t);
  }

  function gg(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
    return cmn((b & d) | (c & ~d), a, b, x, s, t);
  }

  function hh(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
    return cmn(b ^ c ^ d, a, b, x, s, t);
  }

  function ii(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
    return cmn(c ^ (b | ~d), a, b, x, s, t);
  }

  const utf8 = new TextEncoder().encode(input);
  const wordCount = (((utf8.length + 8) >>> 6) + 1) * 16;
  const x = new Int32Array(wordCount);

  for (let i = 0; i < utf8.length; i++) {
    x[i >>> 2] |= utf8[i] << ((i % 4) * 8);
  }
  x[utf8.length >>> 2] |= 0x80 << ((utf8.length % 4) * 8);
  x[wordCount - 2] = utf8.length * 8;

  let a = 1732584193;
  let b = -271733879;
  let c = -1732584194;
  let d = 271733878;

  for (let i = 0; i < wordCount; i += 16) {
    const olda = a;
    const oldb = b;
    const oldc = c;
    const oldd = d;

    a = ff(a, b, c, d, x[i + 0], 7, -680876936);
    d = ff(d, a, b, c, x[i + 1], 12, -389564586);
    c = ff(c, d, a, b, x[i + 2], 17, 606105819);
    b = ff(b, c, d, a, x[i + 3], 22, -1044525330);
    a = ff(a, b, c, d, x[i + 4], 7, -176418897);
    d = ff(d, a, b, c, x[i + 5], 12, 1200080426);
    c = ff(c, d, a, b, x[i + 6], 17, -1473231341);
    b = ff(b, c, d, a, x[i + 7], 22, -45705983);
    a = ff(a, b, c, d, x[i + 8], 7, 1770035416);
    d = ff(d, a, b, c, x[i + 9], 12, -1958414417);
    c = ff(c, d, a, b, x[i + 10], 17, -42063);
    b = ff(b, c, d, a, x[i + 11], 22, -1990404162);
    a = ff(a, b, c, d, x[i + 12], 7, 1804603682);
    d = ff(d, a, b, c, x[i + 13], 12, -40341101);
    c = ff(c, d, a, b, x[i + 14], 17, -1502002290);
    b = ff(b, c, d, a, x[i + 15], 22, 1236535329);

    a = gg(a, b, c, d, x[i + 1], 5, -165796510);
    d = gg(d, a, b, c, x[i + 6], 9, -1069501632);
    c = gg(c, d, a, b, x[i + 11], 14, 643717713);
    b = gg(b, c, d, a, x[i + 0], 20, -373897302);
    a = gg(a, b, c, d, x[i + 5], 5, -701558691);
    d = gg(d, a, b, c, x[i + 10], 9, 38016083);
    c = gg(c, d, a, b, x[i + 15], 14, -660478335);
    b = gg(b, c, d, a, x[i + 4], 20, -405537848);
    a = gg(a, b, c, d, x[i + 9], 5, 568446438);
    d = gg(d, a, b, c, x[i + 14], 9, -1019803690);
    c = gg(c, d, a, b, x[i + 3], 14, -187363961);
    b = gg(b, c, d, a, x[i + 8], 20, 1163531501);
    a = gg(a, b, c, d, x[i + 13], 5, -1444681467);
    d = gg(d, a, b, c, x[i + 2], 9, -51403784);
    c = gg(c, d, a, b, x[i + 7], 14, 1735328473);
    b = gg(b, c, d, a, x[i + 12], 20, -1926607734);

    a = hh(a, b, c, d, x[i + 5], 4, -378558);
    d = hh(d, a, b, c, x[i + 8], 11, -2022574463);
    c = hh(c, d, a, b, x[i + 11], 16, 1839030562);
    b = hh(b, c, d, a, x[i + 14], 23, -35309556);
    a = hh(a, b, c, d, x[i + 1], 4, -1530992060);
    d = hh(d, a, b, c, x[i + 4], 11, 1272893353);
    c = hh(c, d, a, b, x[i + 7], 16, -155497632);
    b = hh(b, c, d, a, x[i + 10], 23, -1094730640);
    a = hh(a, b, c, d, x[i + 13], 4, 681279174);
    d = hh(d, a, b, c, x[i + 0], 11, -358537222);
    c = hh(c, d, a, b, x[i + 3], 16, -722521979);
    b = hh(b, c, d, a, x[i + 6], 23, 76029189);
    a = hh(a, b, c, d, x[i + 9], 4, -640364487);
    d = hh(d, a, b, c, x[i + 12], 11, -421815835);
    c = hh(c, d, a, b, x[i + 15], 16, 530742520);
    b = hh(b, c, d, a, x[i + 2], 23, -995338651);

    a = ii(a, b, c, d, x[i + 0], 6, -198630844);
    d = ii(d, a, b, c, x[i + 7], 10, 1126891415);
    c = ii(c, d, a, b, x[i + 14], 15, -1416354905);
    b = ii(b, c, d, a, x[i + 5], 21, -57434055);
    a = ii(a, b, c, d, x[i + 12], 6, 1700485571);
    d = ii(d, a, b, c, x[i + 3], 10, -1894986606);
    c = ii(c, d, a, b, x[i + 10], 15, -1051523);
    b = ii(b, c, d, a, x[i + 1], 21, -2054922799);
    a = ii(a, b, c, d, x[i + 8], 6, 1873313359);
    d = ii(d, a, b, c, x[i + 15], 10, -30611744);
    c = ii(c, d, a, b, x[i + 6], 15, -1560198380);
    b = ii(b, c, d, a, x[i + 13], 21, 1309151649);
    a = ii(a, b, c, d, x[i + 4], 6, -145523070);
    d = ii(d, a, b, c, x[i + 11], 10, -1120210379);
    c = ii(c, d, a, b, x[i + 2], 15, 718787259);
    b = ii(b, c, d, a, x[i + 9], 21, -343485551);

    a = add(a, olda);
    b = add(b, oldb);
    c = add(c, oldc);
    d = add(d, oldd);
  }

  const words = [a, b, c, d];
  let hex = "";
  for (let i = 0; i < words.length; i++) {
    for (let j = 0; j < 4; j++) {
      hex += ((words[i] >>> (j * 8)) & 0xff).toString(16).padStart(2, "0");
    }
  }
  return hex.toLowerCase();
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const MUATHETOT_PARTNER_KEY =
      Deno.env.get("MUATHETOT_PARTNER_KEY") || DEFAULT_MUATHETOT_KEY;
    const TSR_PARTNER_KEY = Deno.env.get("TSR_PARTNER_KEY");
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let data: Record<string, string> = {};
    const url = new URL(req.url);
    url.searchParams.forEach((value, key) => {
      data[key] = value;
    });

    const contentType = req.headers.get("content-type") || "";
    if (req.method !== "GET") {
      if (contentType.includes("application/x-www-form-urlencoded")) {
        const formData = await req.formData();
        formData.forEach((value, key) => {
          data[key] = value.toString();
        });
      } else if (contentType.includes("application/json")) {
        const jsonBody = await req.json();
        Object.entries(jsonBody || {}).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            data[key] = String(value);
          }
        });
      } else {
        const body = await req.text();
        if (body.trim()) {
          new URLSearchParams(body).forEach((value, key) => {
            data[key] = value;
          });
        }
      }
    }

    console.log("Card callback received:", req.method, data);

    const request_id = (data.request_id || "").trim();
    const status = data.status;
    const declared_value = data.declared_value;
    const value = data.value;
    const amount = data.amount;
    const card_code = (data.code || "").trim();
    const card_serial = (data.serial || "").trim();
    const callback_sign = (data.callback_sign || "").trim().toLowerCase();
    const message = data.message || "";

    if (!request_id) {
      return new Response(
        JSON.stringify({ error: "Missing request_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const partnerKeys = [MUATHETOT_PARTNER_KEY, TSR_PARTNER_KEY].filter(
      (k): k is string => Boolean(k)
    );
    if (partnerKeys.length > 0 && callback_sign && card_code && card_serial) {
      const validSigns = partnerKeys.map((key) => md5Hex(key + card_code + card_serial));
      if (!validSigns.includes(callback_sign)) {
        console.error("Invalid callback_sign!", { received: callback_sign, validSigns });
        return new Response(
          JSON.stringify({ error: "Invalid signature" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const { data: topupRequest, error: findError } = await supabase
      .from("topup_requests")
      .select("*")
      .eq("request_id", request_id)
      .single();

    if (findError || !topupRequest) {
      console.error("Topup request not found for request_id:", request_id);
      return new Response(
        JSON.stringify({ error: "Request not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (topupRequest.status !== "pending") {
      return new Response(
        JSON.stringify({ success: true, message: "Already processed" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const cardStatus = parseInt(status || "0", 10);
    const realCardValue = parseInt(value || "0", 10);
    const declaredVal = parseInt(declared_value || "0", 10);
    const providerReceivedAmount = parseInt(amount || "0", 10);

    if (cardStatus === 99) {
      await supabase
        .from("topup_requests")
        .update({
          card_result: JSON.stringify(data),
          note: `${topupRequest.note || ""} | Đang chờ xử lý (PENDING)`,
        })
        .eq("id", topupRequest.id);

      return new Response(
        JSON.stringify({ success: true, status: "pending" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (cardStatus === 1 || cardStatus === 2) {
      const baseValue = realCardValue > 0 ? realCardValue : declaredVal;
      const creditAmount =
        providerReceivedAmount > 0
          ? providerReceivedAmount
          : baseValue > 0
          ? Math.floor(baseValue * 0.8)
          : 0;

      if (creditAmount > 0) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("balance")
          .eq("user_id", topupRequest.user_id)
          .single();

        if (profile) {
          await supabase
            .from("profiles")
            .update({ balance: Number(profile.balance || 0) + creditAmount })
            .eq("user_id", topupRequest.user_id);
        }
      }

      const resultNote =
        cardStatus === 2
          ? `Thẻ đúng nhưng sai mệnh giá. Khai báo: ${declaredVal}, Thực tế: ${realCardValue}. Cộng ${creditAmount}đ`
          : `Thẻ hợp lệ (${message || "VALID_CARD"}). Mệnh giá: ${baseValue}. Cộng ${creditAmount}đ`;

      await supabase
        .from("topup_requests")
        .update({
          status: "approved",
          card_result: JSON.stringify({ ...data, credit_amount: creditAmount }),
          note: `${topupRequest.note || ""} | ${resultNote}`,
          amount: baseValue,
        })
        .eq("id", topupRequest.id);

      let commissionEarned = 0;
      if (creditAmount > 0) {
        const { data: rpcData, error: commissionError } = await supabase.rpc(
          "reward_referral_commission",
          {
            p_referred_user_id: topupRequest.user_id,
            p_topup_amount: Math.round(creditAmount),
            p_topup_id: topupRequest.id,
          }
        );

        if (commissionError) {
          console.error("Referral commission error:", commissionError);
        } else {
          commissionEarned = Number(rpcData || 0);
          console.log(
            `🎁 Referral commission result for user ${topupRequest.user_id}: ${commissionEarned}đ`
          );
        }
      }

      console.log(`Card approved for user ${topupRequest.user_id}: +${creditAmount}đ`);
      return new Response(
        JSON.stringify({
          success: true,
          status: "approved",
          credited_amount: creditAmount,
          referral_commission: commissionEarned,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const failReason =
      message ||
      (cardStatus === 4
        ? "Nhà mạng hoặc cổng xử lý đang bảo trì"
        : "Thẻ không hợp lệ hoặc dữ liệu thẻ sai");

    await supabase
      .from("topup_requests")
      .update({
        status: "rejected",
        card_result: JSON.stringify({ ...data, credit_amount: 0 }),
        note: `${topupRequest.note || ""} | Thẻ lỗi (${cardStatus}): ${failReason} (Cộng 0đ)`,
      })
      .eq("id", topupRequest.id);

    console.log(`Card rejected (0đ credited) for user ${topupRequest.user_id}: ${failReason}`);

    return new Response(
      JSON.stringify({ success: true, status: "rejected" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("card-callback error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
