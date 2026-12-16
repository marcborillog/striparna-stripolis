import { getDict, pageTexts } from "@/lib/texts";
import { CART_PICKS } from "@/lib/content/home";
import { productGrams } from "@/lib/shipping";
import { NOINDEX } from "@/lib/seo";
import { ONLINE_PAYMENTS } from "@/lib/site";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";
import { CartView } from "@/components/CartView";
import { getProducts } from "@/lib/data";
import { isAdult } from "@/lib/adult";
import type { Pick } from "@/components/CartPicks";

export const metadata = NOINDEX;

export const dynamic = "force-dynamic";

export default async function CartPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = await getDict(lang);
  const stripe = ONLINE_PAYMENTS;
  const pick = (k: keyof typeof t) => t[k] as string;
  const labels = Object.fromEntries(["cartTitle", "cartEmpty", "subtotal", "shipping", "pickup", "post", "name", "email", "phone", "phoneReq", "street", "postcode", "city", "country", "countryDefault", "addressField", "note", "placeOrder", "payOnline", "payLaterNote", "postNote", "shopCta", "postage", "otherCountry", "tooHeavy", "nlAsk", "nlSub", "nlWhat", "nlComics", "nlKids", "nlEvents", "nlLang", "nlNote"].map(k => [k, pick(k as keyof typeof t)]));
  // From the cached product list, not a new database read (Neon transfer, Marc 13 Dec).
  const rows = process.env.DATABASE_URL ? (await getProducts().catch(() => [])).filter(p => p.online) : [];
  // Weight for postage: stored estimate, else from the page count, else a cautious guess from the format.
  const weights = Object.fromEntries(rows.map(r => [r.id, productGrams(r)]));
  const pickupOnly = rows.filter(r => r.pickup_only).map(r => r.id);
  // "Other comics you might like" under the cart (Marc, 12 Dec): everything in stock with a cover; the cart picks from it.
  const products = process.env.DATABASE_URL ? await getProducts({ onlineOnly: true }).catch(() => []) : [];
  const sequel = (title: string) => /\b(vol\.?|volume|book|part|tome|knjiga|del|zv\.?)\s*([2-9]|\d{2})\b|\s[2-9]$|\s[2-9]:|\b[2-9]\s*[–-]\s*\d/i.test(title);
  const picks: Pick[] = products.filter(p => p.stock > 0 && p.image_url?.trim() && p.kind !== "merch").map(p => {
    const text = ((lang === "en" ? p.description_en : p.description_sl) || p.description_en || p.description_sl || "").trim();
    return { id: p.id, slug: p.slug, title: p.title, author: p.author, price_cents: p.price_cents, image_url: p.image_url, stock: p.stock, lang: p.lang, kind: p.kind,
      featured: p.featured, badge: p.badge, text: text.length > 380 ? text.slice(0, 380).replace(/\s+\S*$/, "") + " …" : text,
      ok: !isAdult(p) && !sequel(p.title) && !(p.volume && p.volume > 1) && text.length > 60 };
  });
  return (
    <>
      <Header lang={lang} path="/cart" state={state} announcement={announcement} />
      <main className="band"><div className="wrap"><CartView lang={lang} t={labels} stripe={stripe} weights={weights} pickupOnly={pickupOnly} picks={picks} picksTexts={await pageTexts("cart", CART_PICKS[lang], lang)} /></div></main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
