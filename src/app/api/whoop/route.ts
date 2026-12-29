import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { WHOOP_AUTH, WHOOP_SCOPES, whoopReady } from "@/lib/wearables";

/** Manda al deportista a WHOOP para que autorice a Kurku. */
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/login`);
  if (!whoopReady()) return NextResponse.redirect(`${origin}/cuenta?whoop=error`);

  const state = randomBytes(16).toString("hex");
  const url = new URL(WHOOP_AUTH);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: process.env.WHOOP_CLIENT_ID!,
    redirect_uri: `${origin}/api/whoop/callback`,
    scope: WHOOP_SCOPES,
    state,
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("whoop_state", state, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/whoop" });
  return res;
}
