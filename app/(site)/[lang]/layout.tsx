import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { isLang } from "@/lib/i18n";
import { CartProvider } from "@/components/cart";
import type { Metadata } from "next";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/site";
import "../../site.css";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const sl = lang !== "en";
  return {
    metadataBase: new URL(SITE_URL),
    robots: ALLOW_INDEXING ? undefined : { index: false, follow: false },
    title: { default: sl ? "Striparna Stripolis · stripi v Ljubljani" : "Striparna Stripolis · comic shop in Ljubljana", template: "%s · Striparna Stripolis" },
    description: sl
      ? "Štacuna s stripi na Poljanski 11 v Ljubljani. Stripe izbira Izar Lunaček, risar in festivalski organizator. Slovenski in angleški stripi, podpisane izdaje, spletna trgovina."
      : "Comic shop at Poljanska 11, Ljubljana. Every book picked by cartoonist Izar Lunaček. Slovenian and English comics, signed editions, online shop.",
    openGraph: { siteName: "Striparna Stripolis", locale: sl ? "sl_SI" : "en_GB", type: "website", images: ["/img/police.jpg"] },
  };
}


export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={lang}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Caveat+Brush&family=DM+Mono:wght@400;500&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" rel="stylesheet" />
        <link rel="icon" href="/icon.svg" />
      </head>
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
