import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { TOPICS, authorPages } from "@/lib/topics";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/shop", "/darila", "/about", "/visit", "/shipping", "/privacy"];
  const products = process.env.DATABASE_URL ? await getProducts({ onlineOnly: true }).catch(() => []) : [];
  // One entry per language, each listing both versions (hreflang).
  const entries = (path: string, priority: number, lastModified?: Date) => (["sl", "en"] as const).map(l => ({
    url: `${SITE_URL}/${l}${path}`,
    lastModified,
    changeFrequency: "weekly" as const,
    priority,
    alternates: { languages: { sl: `${SITE_URL}/sl${path}`, en: `${SITE_URL}/en${path}` } },
  }));
  return [
    ...pages.flatMap((p, i) => entries(p, i ? 0.8 : 1)),
    ...Object.values(TOPICS).filter(tp => products.some(tp.match)).flatMap(tp => entries(`/${tp.path}`, 0.8)),
    ...[...authorPages(products).keys()].flatMap(k => entries(`/avtor/${k}`, 0.6)),
    ...products.flatMap(p => entries(`/shop/${p.slug}`, p.stock > 0 ? 0.7 : 0.4, p.updated_at ? new Date(p.updated_at) : undefined)),
  ];
}
