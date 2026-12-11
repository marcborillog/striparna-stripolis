import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, makeSession, sessionDaysLeft, verifySession } from "./lib/auth";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/") {
    const al = req.headers.get("accept-language") || "";
    const lang = /^\s*sl|,\s*sl/i.test(al) || !/en/i.test(al) ? "sl" : "en";
    return NextResponse.redirect(new URL(`/${lang}`, req.url));
  }

  // Website pages: pass the path on (our 404 page uses it for the language); an address without a language
  // (an old link, a typo) is shown as the Slovenian site, so it ends on our own "not found" page.
  if (!pathname.startsWith("/admin")) {
    const headers = new Headers(req.headers);
    if (!/^\/(sl|en)(\/|$)/.test(pathname)) {
      headers.set("x-pathname", `/sl${pathname}`);
      return NextResponse.rewrite(new URL(`/sl${pathname}${req.nextUrl.search}`, req.url), { request: { headers } });
    }
    headers.set("x-pathname", pathname);
    return NextResponse.next({ request: { headers } });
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

export const config = {
  // Everything except API routes, Next's own files, generated images / feeds and files with an extension.
  matcher: ["/", "/admin/:path*", "/((?!api|_next|og|img|admin|sitemap.xml|robots.txt|feed.xml|favicon|icon|apple-touch|.*\\.).*)"],
};
