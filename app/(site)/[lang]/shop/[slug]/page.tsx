import { getDict } from "@/lib/texts";
import { isSigned } from "@/lib/signed";
import Link from "next/link";
import { authorPages } from "@/lib/topics";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { euro } from "@/lib/format";
import { getProduct, getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";
import { Cover } from "@/components/Cover";
import { ProductCard } from "@/components/ProductCard";
import { AddToCart } from "@/components/cart";
import { RequestForm } from "@/components/forms";
import { ONLINE_PAYMENTS, SITE_URL } from "@/lib/site";
import { parcelGrams, postage, productGrams } from "@/lib/shipping";
import { pageMeta } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; slug: string }> }): Promise<Metadata> {
  const { lang, slug } = await params;
  const p = await getProduct(slug);
  if (!p) return {};
  const d = ((lang === "en" ? p.description_en || p.description_sl : p.description_sl || p.description_en) || "").replace(/\s+/g, " ").trim();
  const fallback = lang === "en"
    ? `${p.title} by ${p.author}. ${euro(p.price_cents, "en")} at Striparna Stripolis, Poljanska 11, Ljubljana. Reserve online, pick up in the shop.`
    : `${p.title}, ${p.author}. ${euro(p.price_cents, "sl")} v Striparni Stripolis, Poljanska 11, Ljubljana. Rezerviraj na spletu, prevzemi v trgovini.`;
  const description = d ? (d.length > 155 ? d.slice(0, d.lastIndexOf(" ", 152)) + "…" : d) : fallback;
  // Share image: a 1200×630 card with the cover, title and price (link previews on WhatsApp, Facebook, Instagram DMs…).
  return pageMeta(lang, `/shop/${p.slug}`, `${p.title} · ${p.author}`, description, `/og/p/${p.slug}?l=${lang}`);
}

export default async function ProductPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { slug } = await params;
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = await getDict(lang);
  const p = await getProduct(slug);
  if (!p || !p.online || !p.price_cents || (p.kind !== "merch" && !p.pages)) notFound();
  // Only one language written (often the publisher's English text): show it on both sites (Marc, 18 Dec 2026).
  const text = lang === "en" ? p.description_en || p.description_sl : p.description_sl || p.description_en;
  const all = await getProducts({ onlineOnly: true });
  const authorSlug = [...authorPages(all)].find(([, a]) => a.items.some(x => x.id === p.id))?.[0];
  // Related: in stock only; the same author first, then the same kind and edition language.
  // From other authors, never a later volume (people start a series at vol. 1).
  const first = (a: string) => a.split(",")[0].trim().toLowerCase();
  const others = all.filter(x => x.id !== p.id && x.stock > 0);
  const sameAuthor = others.filter(x => first(x.author) === first(p.author));
  const similar = others.filter(x => !sameAuthor.includes(x) && x.kind === p.kind && x.lang === p.lang && !(x.volume && x.volume > 1));
  const related = [...sameAuthor, ...similar].slice(0, 5);
  return (
    <>
      <Header lang={lang} path={`/shop/${p.slug}`} state={state} announcement={announcement} active="shop" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": ["Book", "Product"], name: p.title, author: p.author.split(/\s*(?:,|&| in | and )\s*/).filter(Boolean).map(name => ({ "@type": "Person", name })), sku: p.slug, ...(p.isbn ? { isbn: p.isbn } : {}),
        // Google's product listings want a GTIN: for a book that is its ISBN-13.
        ...(/^97[89]\d{10}$/.test((p.isbn || "").replace(/-/g, "")) ? { gtin13: (p.isbn || "").replace(/-/g, "") } : {}),
        image: p.image_url ? (p.image_url.startsWith("http") ? p.image_url : `${SITE_URL}${p.image_url}`) : undefined, description: text.slice(0, 300) || p.title,
        inLanguage: p.lang === "sl" ? "sl" : p.lang === "en" ? "en" : undefined,
        offers: { "@type": "Offer", price: (p.price_cents / 100).toFixed(2), priceCurrency: "EUR", url: `${SITE_URL}/${lang}/shop/${p.slug}`,
          availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", itemCondition: "https://schema.org/NewCondition",
          seller: { "@id": `${SITE_URL}/#shop` },
          // Postage inside Slovenia for this one book (our real Pošta rate by weight). No delivery times: we don't promise any.
          ...(() => { const c = ONLINE_PAYMENTS && !p.pickup_only ? postage("SI", parcelGrams([{ grams: productGrams(p), qty: 1 }])) : null;
            return c === null ? {} : { shippingDetails: { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: (c / 100).toFixed(2), currency: "EUR" },
              shippingDestination: { "@type": "DefinedRegion", addressCountry: "SI" } } }; })(),
          // The legal 14-day right to withdraw from an online purchase (ZVPot-1): the buyer pays the return postage, or brings it to the shop.
          ...(ONLINE_PAYMENTS ? { hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", applicableCountry: "SI", returnPolicyCountry: "SI",
            returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 14,
            returnMethod: ["https://schema.org/ReturnByMail", "https://schema.org/ReturnInStore"], returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
            merchantReturnLink: `${SITE_URL}/${lang}/shipping#returns` } } : {}) },
      }) }} />
      <main className="band">
        <div className="wrap">
          <p><Link className="link-arrow" href={`/${lang}/shop`}>← {t.back}</Link></p>
          <div className="prod" style={{ marginTop: 28 }}>
            <Cover src={p.image_url} title={p.title} author={p.author} badge={p.badge} badgeLabel={t.badges[p.badge]} signedLabel={isSigned(p) ? t.badges.signed : undefined} eager />
            <div>
              <div className="who">{authorSlug ? <Link href={`/${lang}/avtor/${authorSlug}`}>{p.author}</Link> : p.author}</div>
              <h1>{p.title}</h1>
              <div className="facts">
                {!(p.kind === "merch" && p.lang === "-") && <span>{t.edition}: <b>{t.langNames[p.lang] || p.lang}</b></span>}
                <span>{p.stock > 1 ? <b>● {t.inStockN(p.stock)}</b> : p.stock === 1 ? <b>● {t.lastCopy}</b> : <b>{t.soldOut}</b>}</span>
              </div>
              <div className="buy">
                <span className="price">{euro(p.price_cents, lang)}</span>
                {p.stock > 0 && <AddToCart label={t.add} added={t.added} product={{ id: p.id, slug: p.slug, title: p.title, author: p.author, price_cents: p.price_cents, image_url: p.image_url, max: p.stock }} />}
              </div>
              {p.stock > 0 && (() => {
                const si = postage("SI", parcelGrams([{ grams: productGrams(p), qty: 1 }]));
                const en = lang === "en";
                if (p.pickup_only) return (
                  <div className="warn-heavy">
                    <b>⚠ {en ? "Very heavy: pickup only" : "Zelo težko: samo prevzem v štacuni"}</b>
                    <p>{en ? "It's a solid piece of stone, so we can't post it. You can buy it online, then pick it up at the shop, Poljanska 11, Ljubljana."
                      : "Gre za masiven kos kamna, zato ga ne pošiljamo po pošti. Kupiš ga lahko na spletu, potem pa ga prevzameš v štacuni, Poljanska 11, Ljubljana."}</p>
                  </div>
                );
                return (
                  <ul className="buynote small">
                    <li>{en ? "Free pickup in the shop, Poljanska 11, Ljubljana" : "Brezplačen prevzem v štacuni, Poljanska 11, Ljubljana"}</li>
                    {si !== null && <li>{en ? `By post within Slovenia: ${euro(si, lang)}` : `Po pošti v Sloveniji: ${euro(si, lang)}`} · <Link href={`/${lang}/shipping`}>{en ? "abroad and returns" : "tujina in vračila"}</Link></li>}
                    {ONLINE_PAYMENTS && <li>{en ? "Secure card payment with Stripe" : "Varno plačilo s kartico prek Stripe"}</li>}
                  </ul>
                );
              })()}
              {p.stock <= 0 && (
                <div style={{ marginBottom: 24 }}>
                  <p>{t.orderIt}</p>
                  <RequestForm what={`${p.author}: ${p.title}`} t={{ what: t.requestWhat, contact: t.requestContact, send: t.requestSend, ok: t.requestOk }} />
                </div>
              )}
              {text && (
                <div className="izar">
                  <div className="label">{t.fromIzar}:</div>
                  <p>{text}</p>
                  {t.translated && <p className="muted small" style={{ margin: 0 }}>{t.translated}</p>}
                </div>
              )}
            </div>
          </div>
          {related.length > 0 && (
            <section style={{ marginTop: 80 }}>
              <div className="sec-head"><h2>{t.related}</h2></div>
              <div className="grid">{related.map(r => <ProductCard key={r.id} p={r} lang={lang} />)}</div>
            </section>
          )}
        </div>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
