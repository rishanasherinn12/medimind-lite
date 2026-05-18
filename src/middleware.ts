import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS    = ["/login", "/signup"];
const ADMIN_PATHS     = ["/admin"];
// All routes that require a logged-in session
const PROTECTED_PATHS = ["/chat", "/admin", "/home"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip API routes and Next.js internals
  if (
    pathname.startsWith("/api")     ||
    pathname.startsWith("/_next")   ||
    pathname.startsWith("/favicon")
  ) {
    return NextResponse.next();
  }

  const uid  = request.cookies.get("mm_uid")?.value;
  const role = request.cookies.get("mm_role")?.value;

  const isPublicPath    = PUBLIC_PATHS.some((p) => pathname.startsWith(p));
  const isAdminPath     = ADMIN_PATHS.some((p) => pathname.startsWith(p));
  const isProtectedPath = PROTECTED_PATHS.some((p) => pathname.startsWith(p));

  // ① Not logged in → send to /login
  if (!uid && isProtectedPath) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // ② Root path — send logged-in users to /home, others to /login
  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = uid ? "/home" : "/login";
    return NextResponse.redirect(url);
  }

  // ③ Already logged in → redirect away from /login and /signup
  if (uid && isPublicPath) {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    return NextResponse.redirect(url);
  }

  // ④ Non-admin trying to access /admin
  if (uid && isAdminPath && role !== "admin") {
    const url = request.nextUrl.clone();
    url.pathname = "/chat";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
