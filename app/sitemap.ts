import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/data";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/shop", "/about", "/visit"];
  const products = process.env.DATABASE_URL ? await getProducts({ onlineOnly: true }).catch(() => []) : [];
  const entry = (path: string, priority: number) => ({
    url: `${SITE_URL}/sl${path}`,
    changeFrequency: "weekly" as const,
    priority,
    alternates: { languages: { sl: `${SITE_URL}/sl${path}`, en: `${SITE_URL}/en${path}` } },
  });
  return [...pages.map((p, i) => entry(p, i ? 0.8 : 1)), ...products.map(p => entry(`/shop/${p.slug}`, 0.6))];
}
