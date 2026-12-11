import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { isLang } from "@/lib/i18n";
import { CartProvider } from "@/components/cart";
import type { Metadata } from "next";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/site";
import { introGate } from "@/components/Intro";
import "../../site.css";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const sl = lang !== "en";
  return {
    metadataBase: new URL(SITE_URL),
    robots: ALLOW_INDEXING ? undefined : { index: false, follow: false },
    title: { default: sl ? "Striparna Stripolis · stripi v Ljubljani" : "Striparna Stripolis · comic shop in Ljubljana", template: "%s · Striparna Stripolis" },
    description: sl
      ? "Striparna v centru Ljubljane, Poljanska 11: slovenski in angleški stripi, grafični romani in manga, ki jih izbira naša ekipa. Rezervirajte na spletu, prevzemite v trgovini."
      : "Comic shop in central Ljubljana, Poljanska 11: Slovenian and English comics, graphic novels and manga picked by our team. Reserve online, pick up in the shop.",
    openGraph: { siteName: "Striparna Stripolis", locale: sl ? "sl_SI" : "en_GB", type: "website", images: ["/img/tienda-espacio.jpg"] },
    twitter: { card: "summary_large_image" },
  };
}


export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script dangerouslySetInnerHTML={{ __html: introGate }} />
        <noscript><style>{"#loader{display:none}"}</style></noscript>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter+Tight:wght@500;700;900&family=DM+Mono:wght@400;500&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" rel="stylesheet" />
        <link rel="icon" href="/favicon.ico" sizes="48x48" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
