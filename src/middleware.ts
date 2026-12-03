// OE-SEC-01: middleware provides early navigation only, never authorization.
// Server application layout and individual API routes verify the DB session.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const token = req.cookies.get("OE_AUTH")?.value;
  const isApp =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/projects") ||
    pathname.startsWith("/client") ||
    pathname.startsWith("/supplier") ||
    pathname.startsWith("/api-module") ||
    pathname.startsWith("/reports") ||
    pathname.startsWith("/users");

  if (isApp && !token) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  // Do not use OE_ROLE for authorization, nor redirect /login on token presence;
  // arbitrary tokens must be rejected by the verified session guard.
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login", "/dashboard/:path*", "/projects/:path*", "/client/:path*",
    "/supplier/:path*", "/api-module/:path*", "/reports/:path*", "/users/:path*",
  ],
};
