import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifySession } from "./lib/auth";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/") {
    const al = req.headers.get("accept-language") || "";
    const lang = /^\s*sl|,\s*sl/i.test(al) || !/en/i.test(al) ? "sl" : "en";
    return NextResponse.redirect(new URL(`/${lang}`, req.url));
  }

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const ok = await verifySession(req.cookies.get(COOKIE)?.value);
    if (!ok) return NextResponse.redirect(new URL("/admin/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/", "/admin/:path*"] };
