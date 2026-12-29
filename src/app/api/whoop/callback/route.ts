import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { whoopReady, whoopToken } from "@/lib/wearables";

/** Vuelta de WHOOP: cambia el código por los tokens y los guarda (solo los ve su dueño). */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const done = (r: "ok" | "error") => {
    const res = NextResponse.redirect(`${origin}/cuenta?whoop=${r}`);
    res.cookies.set("whoop_state", "", { maxAge: 0, path: "/api/whoop" });
    return res;
  };
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  if (!whoopReady() || !code || !state || state !== request.cookies.get("whoop_state")?.value) return done("error");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/login`);
  try {
    const tokens = await whoopToken({ grant_type: "authorization_code", code, redirect_uri: `${origin}/api/whoop/callback` });
    const { error } = await supabase
      .from("integrations")
      .upsert({ profile_id: user.id, ...tokens, last_synced_at: null, last_error: null }, { onConflict: "profile_id" });
    return done(error ? "error" : "ok");
  } catch {
    return done("error");
  }
}
