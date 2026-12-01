import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ROUTES, safeRedirectPath } from "@/lib/routes";

/** OAuth and PKCE email-link landing: exchanges ?code= for a session cookie. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"), ROUTES.profile);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }
  const errorCode = searchParams.get("error_code") === "otp_expired" ? "link" : "callback";
  return NextResponse.redirect(new URL(`${ROUTES.login}?error=${errorCode}`, origin));
}
