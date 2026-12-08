import { getProducts } from "@/lib/data";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Product feed for Google Merchant Center (free listings): every comic shown on the website, in Slovenian. */
export async function GET() {
  const products = process.env.DATABASE_URL ? await getProducts({ onlineOnly: true }).catch(() => []) : [];
  const items = products.filter(p => p.price_cents > 0 && p.image_url && !p.price_tbc).map(p => {
    const desc = (p.description_sl || p.description_en || `${p.title}, ${p.author}`).replace(/\s+/g, " ").trim().slice(0, 4900);
    const img = p.image_url.startsWith("http") ? p.image_url : `${SITE_URL}${p.image_url}`;
    const gtin = /^97[89]\d{10}$/.test(p.isbn || "") ? `<g:gtin>${p.isbn}</g:gtin>` : "<g:identifier_exists>no</g:identifier_exists>";
    return `<item>
<g:id>${p.id}</g:id>
<title>${esc(p.author ? `${p.title} (${p.author})` : p.title).slice(0, 150)}</title>
<description>${esc(desc)}</description>
<link>${SITE_URL}/sl/shop/${encodeURIComponent(p.slug)}</link>
<g:image_link>${esc(img)}</g:image_link>
<g:price>${(p.price_cents / 100).toFixed(2)} EUR</g:price>
<g:availability>${p.stock > 0 ? "in_stock" : "out_of_stock"}</g:availability>
<g:condition>new</g:condition>
${gtin}
${p.author ? `<g:brand>${esc(p.author.slice(0, 70))}</g:brand>` : ""}
<g:google_product_category>784</g:google_product_category>
<g:shipping><g:country>SI</g:country><g:service>Pošta Slovenije</g:service><g:price>4.50 EUR</g:price></g:shipping>
</item>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Striparna Stripolis</title>
<link>${SITE_URL}</link>
<description>Stripi v Ljubljani</description>
${items.join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
