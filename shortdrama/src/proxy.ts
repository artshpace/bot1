import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { loginUrl, requiresAuth } from "@/lib/routes";

// Optimistic check only: it refreshes the session and redirects anonymous
// visitors away from private pages. Roles are verified on the server
// (requireAdmin) and in the database (RLS), never here alone.
export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (!userId && requiresAuth(pathname)) {
    const redirect = NextResponse.redirect(new URL(loginUrl(pathname + search), request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets, images and PWA files.
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|manifest.webmanifest|sw.js|offline.html|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm)$).*)",
  ],
};
