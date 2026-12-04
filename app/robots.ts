import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/sl/cart", "/en/cart", "/sl/thanks", "/en/thanks"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
