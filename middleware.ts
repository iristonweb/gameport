import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/auth/session";
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/api/v1.1/me/avatar" || pathname.startsWith("/api/v1.1/me/avatar/")) {
    return NextResponse.json(
      {
        error: "AVATAR_UPLOAD_DISABLED",
        message: "GAMEPORT использует Steam-аватар. Загрузка своего аватара отключена на текущем этапе.",
      },
      {
        status: 410,
        headers: {
          "cache-control": "no-store",
          "x-gameport-avatar-disabled": "1",
        },
      }
    );
  }
  if (pathname.startsWith("/dashboard")) {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const user = token ? await verifySessionToken(token) : null;
    if (!user) {
      const login = new URL("/login", req.url);
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
  }
  return NextResponse.next();
}
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/api/v1.1/me/avatar",
    "/api/v1.1/me/avatar/:path*",
  ],
};