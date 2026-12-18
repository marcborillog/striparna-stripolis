import { getDict, pageTexts } from "@/lib/texts";
import { HOME } from "@/lib/content/home";
import { isSigned } from "@/lib/signed";
import Link from "next/link";
import type { Metadata } from "next";
import { getArrivals, getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { SHOP, SITE_URL } from "@/lib/site";
import { Footer } from "@/components/Chrome";
import { Cover } from "@/components/Cover";
import { BookCard } from "@/components/BookCard";
import { IzarCorner, XmasGifts, type HBook } from "@/components/HomeBooks";
import { Shelf } from "@/components/Shelf";
import { RequestForm } from "@/components/forms";
import { SurpriseGift } from "@/components/SurpriseGift";
import { SHOW_HOURS } from "@/lib/site";
import { hoursText, hoursSchema } from "@/lib/hours";
import { pageMeta } from "@/lib/seo";
import { euro } from "@/lib/format";
import { HeroWall } from "@/components/HeroWall";
import { getBookOfMonthCached, getHighlightCached, type Highlight } from "@/lib/events";
import { HighlightEvent } from "@/components/HighlightEvent";
import { nowInLjubljana } from "@/lib/format";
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

export default async function Home({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ hl?: string }> }) {
  const { lang, hours, today } = await pageBase(params);
  // Highlighted event (Marc, 16 Dec 2026): the one starred in Admin → Events; no star, no section.
  let highlight: Highlight | null = await getHighlightCached(nowInLjubljana().date).catch(() => null);
  // DESIGN PREVIEW, on this computer only (never on the live site): ?hl=1 with a made-up example event when none is starred.
  const hlAsk = (await searchParams).hl;
  if (!highlight && process.env.NODE_ENV !== "production" && hlAsk) highlight = {
    id: 0, day: "2027-01-09", date: "2027-01-09", time: "20:00", repeat: "", until: null, image_v: 0, has_image: false, highlighted: true,
    title_sl: "Open mic v štacuni", title_en: "Open mic in the shop",
    body_sl: "PRIMER BESEDILA. Kratko besedilo, ki ga napišete pri dogodku v adminu: kdo nastopa, kaj se dogaja, ali je vstop prost.",
    body_en: "EXAMPLE TEXT. The short text you write for the event in the admin: who's on, what happens, whether it's free.",
  };
  const t = await getDict(lang);
  const hx = await pageTexts("home", HOME[lang], lang);
  // The home page only shows what is actually on the shelf
  const online = await getProducts({ onlineOnly: true });
  const products = online.filter(p => p.stock > 0);
  // English comics may have only the publisher's English text: shown on the Slovenian site too (Marc, 18 Dec 2026).
  const desc = (p: (typeof products)[number]) => (lang === "en" ? p.description_en || p.description_sl : p.description_sl || p.description_en);
  const withCover = products.filter(p => p.image_url);
  const gift = products.find(p => p.slug === "skrivnostna-skatla-bozic");
  // Fresh on the shelf: what came in the latest Pinceel boxes (newest first), topped up with titles marked "new".
  // Fresh on the shelf: only what came in a box (or was added) in the last 60 days, newest first (Marc, 12 Dec).
  const arrivals = await getArrivals();
  const since = Date.now() - 60 * 864e5;
  const fresh = products.filter(p => p.kind !== "merch" && !isAdult(p) && (arrivals.get(p.id) ?? 0) >= since)
    .sort((a, b) => (arrivals.get(b.id) ?? 0) - (arrivals.get(a.id) ?? 0)).slice(0, 16);
  // People buy series in order: standalones and first volumes first, later volumes last (Marc, 5 Dec).
  const sequel = (p: (typeof products)[number]) => /\b(vol\.?|volume|book|part|tome|knjiga|del)\s*([2-9]|\d{2})\b|\b[2-9]\s*[–-]\s*\d/i.test(p.title);
  // Our picks (Marc, 12 Dec): first the ones the team ticks as "Our pick" in Stock, then, up to 12, standalones and first volumes
  // in stock with our own review, in an order that changes every week. Never later volumes, erotica or Vivès, merch or what is already above.
  const later = (p: (typeof products)[number]) => sequel(p) || /\b(book|part|volume)\s+(two|three|four|five|six)\b|\s[2-9]$|\s[2-9]:/i.test(p.title);
  const pickable = products.filter(p => p.kind !== "merch" && !later(p) && !isAdult(p) && !p.hero_rank && !fresh.includes(p));
  const week = Math.floor(Date.now() / (7 * 864e5));
  const spin = (id: number) => ((id * 2654435761 + week * 40503) >>> 0) % 1000;
  const handPicked = pickable.filter(p => p.featured);
  const picks = [...handPicked, ...pickable.filter(p => !p.featured && p.kind !== "kids" && desc(p).length > 80).sort((a, b) => spin(a.id) - spin(b.id))].slice(0, Math.max(12, handPicked.length));
  // Made here: every book Zavod Stripolis published (the "Our own edition" tick in Stock), sold-out ones too, those in stock first.
  const made = online.filter(p => p.house).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
  const kids = products.filter(p => p.kind === "kids");
  // Covers for the opening screen: comics on the shelf with a cover, standalones and first volumes only,
  // nothing erotic (Marc's rules), 9 at random
  const introCovers = withCover.filter(p => p.image_url.trim() && p.kind !== "merch" && !sequel(p) && !isAdult(p)).map(p => p.image_url)
    .sort(() => Math.random() - 0.5).slice(0, 9);

  // Comic of the month (Marc, 12 Dec): the Book of the Month set in /admin → Events, with the team's own "why" text.
  // No book set yet: Mrazova vojna with its normal description. Never mention the book club on the web.
  const md = nowInLjubljana().date.slice(5); // "MM-DD", Ljubljana time
  // Up to Christmas Eve, as the gifts section counts down to it (it hides itself from the 25th).
  const xmasSeason = md >= "11-15" && md <= "12-24";
  const bom = await getBookOfMonthCached(nowInLjubljana().date.slice(0, 7) + "-01").catch(() => null);
  const motm = (bom?.product && online.find(p => p.id === bom.product!.id)) || online.find(p => /Mrazova vojna/i.test(p.title));
  const motmWhy = ((lang === "en" ? bom?.why_en : bom?.why_sl) || "").trim() || (motm ? desc(motm) : "");
  const motmMonth = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "sl-SI", { month: "long", year: "numeric", timeZone: "Europe/Ljubljana" }).format(new Date());

  // Pieces from the design prototype (Marc, 12 Dec): shelf of spines, Christmas gifts, Izar's corner.
  const hb = (p: (typeof products)[number]): HBook => ({ id: p.id, slug: p.slug, title: p.title, author: p.author, price: p.price_cents, img: p.image_url,
    lang: p.lang, kids: p.kind === "kids", signed: isSigned(p), text: desc(p).slice(0, 420) });
  const giftable = withCover.filter(p => p.image_url.trim() && p.kind !== "merch" && !later(p) && !isAdult(p));
  // Wall of covers at the top: standalones and first volumes with a real cover, nothing erotic, shuffled once a day.
  const day = Math.floor(Date.now() / 864e5);
  const wallCovers = giftable.map(p => p.image_url).sort((a, b) => ((a.length * 7919 + day) % 97) - ((b.length * 7919 + day) % 97)).slice(0, 48);
  const izar = withCover.filter(p => /Lunaček/i.test(p.author) && p.kind !== "merch")
    .sort((a, b) => Number(/Mrazova vojna/i.test(b.title)) - Number(/Mrazova vojna/i.test(a.title))).map(hb);

  return (
    <>
      <Intro covers={introCovers} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "BookStore", name: SHOP.name, url: `${SITE_URL}/${lang}`, "@id": `${SITE_URL}/#shop`, image: `${SITE_URL}/img/shop-room.jpg`, priceRange: "€€", logo: `${SITE_URL}/icon-512.png`,
        hasMap: "https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana",
        telephone: SHOP.phone, email: SHOP.email, sameAs: [SHOP.instagram, SHOP.facebook],
        address: { "@type": "PostalAddress", streetAddress: SHOP.street, addressLocality: SHOP.city, postalCode: SHOP.zip, addressCountry: "SI" },
        ...(SHOW_HOURS ? { openingHoursSpecification: hoursSchema(hours) } : {}),
      }) }} />
      <main>
        <HeroWall lang={lang} covers={wallCovers} />

        {motm && (
          <section className="motm">
            <div className="wrap">
              <Link href={`/${lang}/shop/${motm.slug}`} className="motm-cover" aria-label={motm.title}>
                <Cover src={motm.image_url} title={motm.title} author={motm.author} badge={isSigned(motm) ? "signed" : undefined} badgeLabel={t.badges.signed} />
              </Link>
              <div className="motm-copy">
                <span className="eyebrow">{lang === "en" ? "Comic of the month" : "Strip meseca"} · {motmMonth}</span>
                <h2>{motm.title}</h2>
                <p className="motm-author">{motm.author}</p>
                {motmWhy && <p className="motm-why">{motmWhy}</p>}
                <div className="motm-buy">
                  <b>{euro(motm.price_cents, lang)}</b>
                  <Link className="btn pink" href={`/${lang}/shop/${motm.slug}`}>{lang === "en" ? "See the book" : "Na stran knjige"} →</Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Highlighted event, just under the comic of the month (Marc, 16 Dec). */}
        {highlight && <HighlightEvent e={highlight} lang={lang} photo={highlight.id === 0 ? "/img/shop-room.jpg" : undefined} />}

        {/* Fresh on the shelf: right after the event, before Christmas (Marc, 18 Dec). The walk into the shop moved to Visit. */}
        {fresh.length > 0 && (
          <section className="band">
            <div className="wrap">
              <Shelf className="cards" prev="←" next="→" head={<div><h2>{t.newTitle}</h2><Link className="link-arrow" href={`/${lang}/shop`}>{t.allBooks} →</Link></div>}>
                {fresh.map((p, i) => <BookCard key={p.id} p={p} lang={lang} i={i + 2} />)}
              </Shelf>
            </div>
          </section>
        )}

        {/* The shelf of spines is off for now (Marc, 14 Dec); to bring it back: <SpineShelf lang={lang} books={spines} /> */}

        {/* Christmas gifts and Our picks recommend the same comics, so only one shows (Marc, 14 Dec):
            Christmas gifts from 15 November to Christmas Day, Our picks the rest of the year. */}
        {xmasSeason ? <XmasGifts lang={lang} books={giftable.map(hb)} texts={hx} /> : (
          <section className="band">
            <div className="wrap">
              <Shelf className="cards" prev="←" next="→" head={<div><h2>{t.picksTitle}</h2><p>{t.picksText}</p></div>}>
                {picks.map((p, i) => <BookCard key={p.id} p={p} lang={lang} i={i} />)}
              </Shelf>
            </div>
          </section>
        )}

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


        <IzarCorner lang={lang} books={izar} texts={hx} />

        {made.length > 0 && <section className="made band">
          <div className="wrap">
            <div>
              <h2>{t.homemadeTitle}</h2>
              <p style={{ marginTop: 16 }}>{t.homemadeText}</p>
              <Link className="btn" href={`/${lang}/shop?f=merch`}>{t.homemadeAll} →</Link>
            </div>
            <div className="covers">
              {made.map(p => (
                <Link key={p.id} href={`/${lang}/shop/${p.slug}`}><Cover src={p.image_url} title={p.title} author={p.author} badge={p.badge} badgeLabel={t.badges[p.badge]} signedLabel={isSigned(p) ? t.badges.signed : undefined} /></Link>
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
                    <span>{t.days[h.dow]}</span>
                    <span className="t">{hoursText(h, t.closed)}</span>
                    <span className="who"></span>
                  </li>
                ))}
              </ul></>}
            </div>
            <figure className="loc-photo">
              <img src="/img/shop-front.jpg" alt={lang === "sl" ? "Vhod v Striparno Stripolis na Poljanski 11" : "The door of Striparna Stripolis at Poljanska 11"} loading="lazy" style={{ objectPosition: "30% 50%" }} />
              <figcaption><span className="eyebrow">{t.locLabel} · 01</span><b>Poljanska 11</b></figcaption>
            </figure>
          </div>
        </section>

      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
