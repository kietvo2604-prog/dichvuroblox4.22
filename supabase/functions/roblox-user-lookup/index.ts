import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { username, userId } = await req.json();

    let targetId: number | null = null;
    let resolvedUsername = "";
    let displayName = "";

    if (userId) {
      const res = await fetch(`https://users.roblox.com/v1/users/${Number(userId)}`);
      if (res.ok) {
        const data = await res.json();
        targetId = data.id;
        resolvedUsername = data.name;
        displayName = data.displayName || data.name;
      }
    } else if (username && String(username).trim()) {
      const cleanName = String(username).trim();
      const searchRes = await fetch("https://users.roblox.com/v1/usernames/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usernames: [cleanName],
          excludeBannedUsers: false,
        }),
      });

      if (searchRes.ok) {
        const searchData = await searchRes.json();
        const found = searchData?.data?.[0];
        if (found) {
          targetId = found.id;
          resolvedUsername = found.name;
          displayName = found.displayName || found.name;
        }
      }
    }

    if (!targetId) {
      return new Response(
        JSON.stringify({ found: false, error: "Không tìm thấy tài khoản Roblox" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const thumbRes = await fetch(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${targetId}&size=150x150&format=Png&isCircular=false`
    );
    let avatarUrl: string | null = null;
    if (thumbRes.ok) {
      const thumbData = await thumbRes.json();
      avatarUrl = thumbData?.data?.[0]?.imageUrl || null;
    }

    return new Response(
      JSON.stringify({
        found: true,
        userId: targetId,
        username: resolvedUsername,
        displayName,
        avatarUrl,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ found: false, error: (err as Error).message || "Lỗi kết nối Roblox API" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
