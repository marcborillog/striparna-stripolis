import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { isLang } from "@/lib/i18n";
import { CartProvider } from "@/components/cart";
import type { Metadata } from "next";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/site";
import { Bebas_Neue, DM_Mono, DM_Sans, Inter_Tight } from "next/font/google";
import localFont from "next/font/local";
import { introGate } from "@/components/Intro";
import { NewsletterPopup } from "@/components/NewsletterPopup";
import { cookies } from "next/headers";
import { COOKIE, verifySession } from "@/lib/auth";
import { TextEditor } from "@/components/TextEditor";
import "../../site.css";

// Fonts are downloaded at build time and served from our own domain: faster, and no visitor data goes to Google.
const display = Bebas_Neue({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--f-display", display: "swap" });
const marker = Inter_Tight({ weight: ["500", "700", "900"], subsets: ["latin", "latin-ext"], variable: "--f-marker", display: "swap" });
// "Post" by Guaschetti, Apache 2.0, file in app/fonts. Č/č were added by us (caron copied from Š), the original has none.
const post = localFont({ src: "../../fonts/Post.otf", variable: "--f-post", display: "swap" });
const mono = DM_Mono({ weight: ["400", "500"], subsets: ["latin", "latin-ext"], variable: "--f-mono", display: "swap" });
const text = DM_Sans({ subsets: ["latin", "latin-ext"], axes: ["opsz"], variable: "--f-text", display: "swap" });

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const sl = lang !== "en";
  return {
    metadataBase: new URL(SITE_URL),
    robots: ALLOW_INDEXING ? undefined : { index: false, follow: false },
    title: { default: sl ? "Striparna Stripolis · stripi v Ljubljani" : "Striparna Stripolis · comic shop in Ljubljana", template: "%s · Striparna Stripolis" },
    description: sl
      ? "Striparna v centru Ljubljane, Poljanska 11: slovenski in angleški stripi in grafični romani, ki jih izbira naša ekipa. Rezerviraj na spletu, prevzemi v trgovini."
      : "Comic shop in central Ljubljana, Poljanska 11: Slovenian and English comics and graphic novels, picked by our team. Reserve online, pick up in the shop.",
    openGraph: { siteName: "Striparna Stripolis", locale: sl ? "sl_SI" : "en_GB", type: "website", images: ["/img/shop-room.jpg"] },
    twitter: { card: "summary_large_image" },
  };
}


const STATS_BEACON = `try{if(localStorage.getItem("stripolis-staff"))throw 0;var s=document.createElement("script");s.defer=true;s.src="https://static.cloudflareinsights.com/beacon.min.js";s.setAttribute("data-cf-beacon",'{"token": "c348a1fc70384d7281c1f72bff70e1d8"}');document.head.appendChild(s)}catch(e){}`;

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const admin = !!(await verifySession((await cookies()).get(COOKIE)?.value));
  return (
    <html lang={lang} className={`${admin ? "no-intro " : ""}${display.variable} ${marker.variable} ${mono.variable} ${text.variable} ${post.variable}`} suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script dangerouslySetInnerHTML={{ __html: introGate }} />
        <noscript><style>{"#loader{display:none}"}</style></noscript>
        <link rel="icon" href="/favicon.ico" sizes="48x48" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        {/* Visit statistics (Marc, 13 Dec 2026): Cloudflare Web Analytics, no cookies and no personal data; public pages only, not the admin.
            Marc, 16 Dec: our own visits don't count. No beacon when logged in to the admin, nor in a browser that has ever
            opened the admin (it leaves a "staff" mark in localStorage), so the figures are real customers only. */}
        {process.env.VERCEL_ENV === "production" && !admin && (
          <script dangerouslySetInnerHTML={{ __html: STATS_BEACON }} />
        )}
      </head>
      <body>
        <CartProvider>{children}</CartProvider>
        <NewsletterPopup lang={lang} />
        {/* Logged in to the admin: edit the texts right on the page (Marc, 14 Dec 2026). */}
        {admin && <TextEditor lang={lang} />}
      </body>
    </html>
  );
}
