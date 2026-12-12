import Link from "next/link";
import type { Metadata } from "next";
import { dict } from "@/lib/i18n";
import { getProducts, freshFromBoxes } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { SHOP, SITE_URL } from "@/lib/site";
import { Header, Footer, statusText } from "@/components/Chrome";
import { Cover } from "@/components/Cover";
import { teaser } from "@/components/ProductCard";
import { BookCard } from "@/components/BookCard";
import { IzarCorner, SpineShelf, XmasGifts, type HBook } from "@/components/HomeBooks";
import { Shelf } from "@/components/Shelf";
import { RequestForm } from "@/components/forms";
import { SurpriseGift } from "@/components/SurpriseGift";
import { SHOW_HOURS } from "@/lib/site";
import { pageMeta } from "@/lib/seo";
import { euro } from "@/lib/format";
import { Intro } from "@/components/Intro";
import { isAdult } from "@/lib/adult";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const m = pageMeta(lang, "", undefined, lang === "en"
    ? "Striparna Stripolis, Poljanska 11, Ljubljana: comics and graphic novels in Slovenian and English, picked by our team."
    : "Striparna Stripolis, Poljanska 11, Ljubljana: stripi in grafični romani v slovenščini in angleščini, ki jih izbira naša ekipa.");
  return { ...m, title: { absolute: lang === "en" ? "Striparna Stripolis · comics and graphic novels in Ljubljana" : "Striparna Stripolis · stripi in grafični romani v Ljubljani" } };
}

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, today, announcement } = await pageBase(params);
  const t = dict(lang);
  // The home page only shows what is actually on the shelf
  const products = (await getProducts({ onlineOnly: true })).filter(p => p.stock > 0);
  const desc = (p: (typeof products)[number]) => (lang === "en" ? p.description_en : p.description_sl);
  const withCover = products.filter(p => p.image_url);
  const hero = products.filter(p => p.hero_rank).sort((a, b) => (a.hero_rank ?? 9) - (b.hero_rank ?? 9));
  const fan = [...hero, ...withCover.filter(p => !hero.includes(p) && desc(p).length > 120)].slice(0, 4);
  const gift = products.find(p => p.slug === "skrivnostna-skatla-bozic");
  const top = fan[0];
  // Fresh on the shelf: what came in the latest Pinceel boxes (newest first), topped up with titles marked "new".
  const boxIds = await freshFromBoxes();
  const fromBoxes = boxIds.map(id => products.find(p => p.id === id)).filter((p): p is (typeof products)[number] => !!p && p.kind !== "merch");
  const fresh = [...fromBoxes, ...products.filter(p => p.badge === "new" && !fromBoxes.includes(p))].slice(0, 16);
  // People buy series in order: standalones and first volumes first, later volumes last (Marc, 5 Dec).
  const sequel = (p: (typeof products)[number]) => /\b(vol\.?|volume|book|part|tome|knjiga|del)\s*([2-9]|\d{2})\b|\b[2-9]\s*[–-]\s*\d/i.test(p.title);
  const picks = products.filter(p => desc(p).length > 80 && !fresh.includes(p) && p.kind !== "kids" && !p.hero_rank)
    .sort((a, b) => Number(sequel(a)) - Number(sequel(b)) || Number(b.featured) - Number(a.featured)).slice(0, 14);
  const made = products.filter(p => /Graščina/.test(p.title) && p.badge !== "set").slice(0, 3);
  const kids = products.filter(p => p.kind === "kids");
  // Covers for the opening screen: comics on the shelf with a cover, standalones and first volumes only,
  // nothing erotic (Marc's rules), 9 at random
  const introCovers = withCover.filter(p => p.image_url.trim() && p.kind !== "merch" && !sequel(p) && !isAdult(p)).map(p => p.image_url)
    .sort(() => Math.random() - 0.5).slice(0, 9);

  // Pieces from the design prototype (Marc, 12 Dec): shelf of spines, Christmas gifts, Izar's corner.
  const hb = (p: (typeof products)[number]): HBook => ({ id: p.id, slug: p.slug, title: p.title, author: p.author, price: p.price_cents, img: p.image_url,
    lang: p.lang, kids: p.kind === "kids", text: desc(p).slice(0, 420) });
  // Later volumes stay out (also "Swamp Thing 2", "Esther's Notebooks 2", "Book Two").
  const later = (p: (typeof products)[number]) => sequel(p) || /\b(book|part|volume)\s+(two|three|four|five|six)\b|\s[2-9]$|\s[2-9]:/i.test(p.title);
  const giftable = withCover.filter(p => p.image_url.trim() && p.kind !== "merch" && !later(p) && !isAdult(p));
  const spines = giftable.slice(0, 40).map(hb);
  const izar = withCover.filter(p => /Lunaček/i.test(p.author) && p.kind !== "merch")
    .sort((a, b) => Number(/Mrazova vojna/i.test(b.title)) - Number(/Mrazova vojna/i.test(a.title))).map(hb);

  return (
    <>
      <Intro covers={introCovers} />
      <Header lang={lang} path="" state={state} announcement={announcement} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "BookStore", name: SHOP.name, url: `${SITE_URL}/${lang}`, "@id": `${SITE_URL}/#shop`, image: `${SITE_URL}/img/tienda-espacio.jpg`, priceRange: "€€", logo: `${SITE_URL}/icon-512.png`,
        hasMap: "https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana",
        telephone: SHOP.phone, email: SHOP.email, sameAs: [SHOP.instagram, SHOP.facebook],
        address: { "@type": "PostalAddress", streetAddress: SHOP.street, addressLocality: SHOP.city, postalCode: SHOP.zip, addressCountry: "SI" },
        ...(SHOW_HOURS ? { openingHoursSpecification: hours.filter(h => h.is_open).map(h => ({ "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][h.dow], opens: h.opens, closes: h.closes })) } : {}),
      }) }} />
      <main>
        <section className="hero">
          <div className="floaties" aria-hidden="true"><i>!</i><i>?</i><i>★</i><i>…</i></div>
          <div className="wrap">
            <div>
              <div className="chips">{t.heroTags.map(x => <span key={x} className="chip-tag">{x}</span>)}</div>
              <h1><span className="marker">{t.heroLead}</span>{t.heroBig}</h1>
              <p>{t.heroText}</p>
              <div className="ctas">
                <Link className="btn" href={`/${lang}/shop`}>{t.shopCta} →</Link>
                <Link className="btn ghost" href={`/${lang}/visit`}>{t.visitCta} →</Link>
              </div>
              {SHOW_HOURS && <p className="status-chip"><span className={`dot ${state.open ? "on" : ""}`} />{statusText(lang, state)}</p>}
            </div>
            <div className="fan">
              {fan.map((p, i) => (
                <Link key={p.id} href={`/${lang}/shop/${p.slug}`} aria-label={p.title}>
                  <Cover src={p.image_url} title={p.title} author={p.author} eager={i < 2} />
                </Link>
              ))}
              {top && (
                <div className="bubble">
                  “{teaser(desc(top), 110)}”
                  <small>{t.fromIzar} · {top.title}</small>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="space">
          <figure>
            <img src="/img/tienda-espacio.jpg" alt={lang === "sl" ? "Notranjost Striparne Stripolis na Poljanski 11" : "Inside Striparna Stripolis at Poljanska 11"} loading="lazy" />
            <figcaption className="wrap"><span className="eyebrow">{t.locLabel}</span><b>Poljanska 11, Ljubljana</b></figcaption>
          </figure>
        </section>

        <SpineShelf lang={lang} books={spines} />

        <XmasGifts lang={lang} books={giftable.map(hb)} />

        <section className="band">
          <div className="wrap">
            <Shelf className="cards" prev="←" next="→" head={<div><h2>{t.picksTitle}</h2><p>{t.picksText}</p></div>}>
              {picks.map((p, i) => <BookCard key={p.id} p={p} lang={lang} i={i} />)}
            </Shelf>
          </div>
        </section>

        <SurpriseGift label={t.boxTitle} head={<>
          <span className="eyebrow">{t.boxLabel}</span>
          <h2>{t.boxTitle}</h2>
          <p>{t.boxText}</p>
          <ul className="sgift-list">{t.boxIncl.map(x => <li key={x}>{x}</li>)}</ul>
          <div className="sgift-buy">
            <Link className="btn" href={`/${lang}/shop/skrivnostna-skatla-bozic`}>{t.boxCta} →</Link>
            {gift && <span className="sgift-price">{euro(gift.price_cents, lang)}</span>}
          </div>
        </>} />

        {fresh.length > 0 && (
          <section className="band">
            <div className="wrap">
              <Shelf className="cards" prev="←" next="→" head={<div><h2>{t.newTitle}</h2><Link className="link-arrow" href={`/${lang}/shop`}>{t.allBooks} →</Link></div>}>
                {fresh.map((p, i) => <BookCard key={p.id} p={p} lang={lang} i={i + 2} />)}
              </Shelf>
            </div>
          </section>
        )}

        <IzarCorner lang={lang} books={izar} />

        {made.length > 0 && <section className="made band">
          <div className="wrap">
            <div>
              <h2>{t.homemadeTitle}</h2>
              <p style={{ marginTop: 16 }}>{t.homemadeText}</p>
              <Link className="btn" href={`/${lang}/shop?f=sl`}>{t.filters.sl} →</Link>
            </div>
            <div className="covers">
              {made.map(p => (
                <Link key={p.id} href={`/${lang}/shop/${p.slug}`}><Cover src={p.image_url} title={p.title} author={p.author} badge={p.badge} badgeLabel={t.badges[p.badge]} /></Link>
              ))}
            </div>
          </div>
        </section>}

        {kids.length > 0 && (
          <section className="band">
            <div className="wrap">
              <Shelf className="cards" prev="←" next="→" head={<div><h2>{t.kidsTitle}</h2><Link className="link-arrow" href={`/${lang}/shop?f=kids`}>{t.filters.kids} →</Link></div>}>
                {kids.map((p, i) => <BookCard key={p.id} p={p} lang={lang} i={i + 4} />)}
              </Shelf>
            </div>
          </section>
        )}

        <section className="ask band" id="zelja">
          <div className="wrap">
            <div>
              <h2>{t.requestTitle}</h2>
              <p style={{ marginTop: 14 }}>{t.requestText}</p>
            </div>
            <RequestForm t={{ what: t.requestWhat, contact: t.requestContact, send: t.requestSend, ok: t.requestOk }} />
          </div>
        </section>

        <section className="visit band" id="obisk">
          <div className="wrap">
            <div>
              <h2>{t.visitTitle}</h2>
              <p style={{ marginTop: 14, fontSize: 19 }}>{t.visitText}</p>
              <p className="addr">{t.address}</p>
              <div className="ctas"><a className="btn" href="https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana">{t.directions} →</a><a className="btn ghost" href="tel:+38641971641">{t.call}</a></div>
              {SHOW_HOURS && <><h3 style={{ margin: "28px 0 10px" }}>{t.hoursTitle}</h3>
              <ul className="hours">
                {hours.map(h => (
                  <li key={h.dow} className={h.dow === today.dow ? "today" : ""}>
                    <span>{t.days[h.dow]}{h.dow === 5 && h.is_open && <span className="new">{t.badges.new}</span>}</span>
                    <span className="t">{h.is_open ? `${h.opens}–${h.closes}` : t.closed}</span>
                    <span className="who"></span>
                  </li>
                ))}
              </ul></>}
            </div>
            <figure className="loc-photo">
              <img src="/img/tienda-sofas.jpg" alt={lang === "sl" ? "Kavča in police v Striparni Stripolis" : "Sofas and shelves at Striparna Stripolis"} loading="lazy" />
              <figcaption><span className="eyebrow">{t.locLabel} · 01</span><b>Poljanska 11</b></figcaption>
            </figure>
          </div>
        </section>

        <section className="events band">
          <div className="wrap">
            <div className="big">Tinta<span>&amp; fest</span></div>
            <div>
              <h2>{t.eventsTitle}</h2>
              <p style={{ marginTop: 14, fontSize: 19 }}>{t.eventsText}</p>
              <a className="link-arrow" href="https://www.instagram.com/striparnastripolis">Instagram →</a>
            </div>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
