import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, makeSession, sessionDaysLeft, verifySession } from "./lib/auth";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/") {
    const al = req.headers.get("accept-language") || "";
    const lang = /^\s*sl|,\s*sl/i.test(al) || !/en/i.test(al) ? "sl" : "en";
    return NextResponse.redirect(new URL(`/${lang}`, req.url));
  }

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const cookie = req.cookies.get(COOKIE)?.value;
    const user = await verifySession(cookie);
    if (!user) return NextResponse.redirect(new URL("/admin/login", req.url));
    if (sessionDaysLeft(cookie) < 399) {
      const res = NextResponse.next();
      const { value, maxAge } = await makeSession(user);
      res.cookies.set(COOKIE, value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge, path: "/" });
      return res;
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ["/", "/admin/:path*"] };
