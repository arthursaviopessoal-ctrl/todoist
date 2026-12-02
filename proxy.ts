import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, readSessionToken } from "@/lib/auth/session";

export async function proxy(request: NextRequest) {
  const user = await readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  const { pathname } = request.nextUrl;
  const authRoutes = ["/login", "/register"];

  // Redirect unauthenticated users away from protected routes
  if (!user && !authRoutes.includes(pathname) && !pathname.startsWith("/api/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    const res = NextResponse.redirect(url);
    // Limpa cookie inválido/expirado
    if (request.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  // Redirect authenticated users away from auth pages
  if (user && authRoutes.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
