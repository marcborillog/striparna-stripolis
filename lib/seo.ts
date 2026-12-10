import type { Metadata } from "next";

/** Canonical URL + hreflang (sl, en, x-default → sl) and page title/description for a public page. */
export function pageMeta(lang: string, path: string, title: string | undefined, description: string, image?: string): Metadata {
  return {
    ...(title ? { title } : {}),
    description,
    alternates: {
      canonical: `/${lang}${path}`,
      languages: { sl: `/sl${path}`, en: `/en${path}`, "x-default": `/sl${path}` },
    },
    openGraph: {
      url: `/${lang}${path}`, ...(title ? { title } : {}), description, siteName: "Striparna Stripolis",
      locale: lang === "en" ? "en_GB" : "sl_SI", type: "website", images: [image?.startsWith("/og/") ? { url: image, width: 1200, height: 630 } : image || "/img/tienda-espacio.jpg"],
    },
    twitter: { card: "summary_large_image" },
  };
}

type P = { params: Promise<{ lang: string }> };
/** generateMetadata for a static page: texts per language. */
export const staticMeta = (path: string, sl: [string | undefined, string], en: [string | undefined, string]) =>
  async ({ params }: P): Promise<Metadata> => {
    const { lang } = await params;
    const [title, description] = lang === "en" ? en : sl;
    return pageMeta(lang, path, title, description);
  };

export const NOINDEX: Metadata = { robots: { index: false, follow: false } };
