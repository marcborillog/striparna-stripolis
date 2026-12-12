import { SHOW_HOURS, SHOP } from "@/lib/site";
import { hoursText } from "@/lib/hours";
import { staticMeta } from "@/lib/seo";
import { dict } from "@/lib/i18n";
import { pageBase } from "@/lib/page";
import { Header, Footer, statusText } from "@/components/Chrome";
import { NewsletterForm } from "@/components/forms";
import "./visit.css";

export const generateMetadata = staticMeta("/visit", ["Pridite brskat: Poljanska 11, Ljubljana", "Striparna Stripolis, Poljanska cesta 11, Ljubljana: dobre police, udobni kavči in nekdo, ki ve, kaj vam bo všeč. Kako do nas in kontakt."], ["Come and browse: Poljanska 11, Ljubljana", "Striparna Stripolis, Poljanska cesta 11, Ljubljana: good shelves, comfortable sofas and someone who knows what you'll like. How to find us and get in touch."]);

export const dynamic = "force-dynamic";

/* The space / Visit (Marc, 12 Dec): come and browse · more than a comic shop (the second room, not ready yet → newsletter) · find us.
   English: Marc's text. Slovene: my translation, for Izar to check. */
const C = {
  en: {
    kicker: "Visit us",
    title: "Come and browse.",
    lead: "Good shelves, comfortable sofas and someone who knows what you'll like.",
    text: [
      "Stripolis is a place to discover comics, find your next favourite read or simply spend some time surrounded by good stories and interesting people.",
      "Come browse the shelves, settle into a sofa, ask us for a recommendation or see what's happening in the space. Whether you're a regular or just passing by, there's always room for you.",
    ],
    moreKicker: "Coming soon",
    moreTitle: "More than just a comic book shop",
    moreText: "We're getting a second room ready. It will be a place for workshops, jam sessions, open mics, meet-ups, concerts and all kinds of creative activities, and during the day a space where you can simply come and create.",
    moreNot: "It isn't ready yet. Want to know when the first events start? Join our newsletter and you'll be the first to hear.",
    things: ["Workshops", "Jam sessions", "Open mics", "Meet-ups", "Concerts", "Creative days"],
    nlNote: "About once a month: new arrivals and events. No spam.",
    findKicker: "Find us",
    findTitle: "Poljanska 11",
    where: "In the centre of Ljubljana, a short walk from the Central Market (Vodnikov trg) and the Dragon Bridge.",
    hoursTitle: "Opening hours",
    contactTitle: "Contact",
    mapTitle: "Map: Striparna Stripolis, Poljanska cesta 11, Ljubljana",
    google: "Open in Google Maps",
  },
  sl: {
    kicker: "Obiščite nas",
    title: "Pridite brskat.",
    lead: "Dobre police, udobni kavči in nekdo, ki ve, kaj vam bo všeč.",
    text: [
      "Stripolis je prostor, kjer odkrivate stripe, najdete svoje naslednje najljubše branje ali preprosto preživite nekaj časa med dobrimi zgodbami in zanimivimi ljudmi.",
      "Pobrskajte po policah, se udobno namestite na kavč, nas vprašajte za priporočilo ali poglejte, kaj se dogaja v prostoru. Ne glede na to, ali ste stalni gost ali samo mimoidoči, prostor za vas se vedno najde.",
    ],
    moreKicker: "Kmalu",
    moreTitle: "Več kot le striparna",
    moreText: "Pripravljamo drugi prostor. Namenjen bo delavnicam, jam sessionom, odprtim odrom, srečanjem, koncertom in vsem vrstam ustvarjalnih dejavnosti, čez dan pa bo prostor, kamor lahko preprosto pridete ustvarjat.",
    moreNot: "Še ni pripravljen. Bi radi izvedeli, ko začnemo z dogodki? Prijavite se na naše novice in izvedeli boste med prvimi.",
    things: ["Delavnice", "Jam sessioni", "Odprti odri", "Srečanja", "Koncerti", "Ustvarjalni dnevi"],
    nlNote: "Približno enkrat na mesec: novosti in dogodki. Brez spama.",
    findKicker: "Kje smo",
    findTitle: "Poljanska 11",
    where: "V središču Ljubljane, le nekaj korakov od tržnice na Vodnikovem trgu in Zmajskega mostu.",
    hoursTitle: "Odpiralni čas",
    contactTitle: "Kontakt",
    mapTitle: "Zemljevid: Striparna Stripolis, Poljanska cesta 11, Ljubljana",
    google: "Odpri v Google Zemljevidih",
  },
};

// Poljanska cesta 11 (OpenStreetMap). The OSM map sets no cookies.
const LAT = 46.05062, LON = 14.51269;
const OSM = `https://www.openstreetmap.org/export/embed.html?bbox=${LON - 0.006}%2C${LAT - 0.0028}%2C${LON + 0.006}%2C${LAT + 0.0028}&layer=mapnik&marker=${LAT}%2C${LON}`;

export default async function Visit({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, closures, today, announcement } = await pageBase(params);
  const t = dict(lang);
  const x = C[lang === "en" ? "en" : "sl"];
  return (
    <>
      <Header lang={lang} path="/visit" state={state} announcement={announcement} active="visit" />
      <main className="vs">
        {/* 1 · Come and browse */}
        <section className="vs-browse">
          <div className="wrap">
            <div className="vs-browse-copy">
              <p className="vs-kicker">{x.kicker}</p>
              <h1>{x.title}</h1>
              <p className="vs-lead">{x.lead}</p>
              {x.text.map(p => <p key={p}>{p}</p>)}
              <a className="vs-btn" href="#find">{x.findKicker} ↓</a>
            </div>
            <figure className="vs-photo">
              <img src="/img/shop-room.jpg" alt={lang === "sl" ? "Fotelja in police v Striparni Stripolis" : "Armchairs and shelves at Striparna Stripolis"} />
            </figure>
          </div>
        </section>

        {/* 2 · More than a comic shop: the second room, not ready yet → newsletter */}
        <section className="vs-more">
          <div className="wrap">
            <p className="vs-kicker">{x.moreKicker}</p>
            <h2>{x.moreTitle}</h2>
            <ul className="vs-things" aria-label={x.moreTitle}>
              {x.things.map((w, i) => <li key={w} style={{ ["--r" as string]: `${[-3, 2, -1.5, 3, -2.5, 1.5][i]}deg` }}>{w}</li>)}
            </ul>
            <div className="vs-more-grid">
              <p className="vs-more-text">{x.moreText}</p>
              <div className="vs-nl">
                <p className="vs-nl-title">{x.moreNot}</p>
                <NewsletterForm lang={lang} id="nl-visit" lists="events" t={{ email: t.email, send: t.newsletterSend, ok: t.newsletterOk }} />
                <p className="vs-nl-note">{x.nlNote}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 3 · Find us */}
        <section id="find" className="vs-find">
          <div className="wrap">
            <div className="vs-find-info">
              <p className="vs-kicker">{x.findKicker}</p>
              <h2>{x.findTitle}</h2>
              <p className="vs-addr">{SHOP.street}<br />{SHOP.zip} {SHOP.city}</p>
              <p>{x.where}</p>
              <p><a className="vs-link" href="https://maps.google.com/?q=Poljanska+cesta+11,+1000+Ljubljana">{t.directions} →</a></p>
              {SHOW_HOURS && <>
                <h3>{x.hoursTitle}</h3>
                <p className="vs-now"><span className={`dot ${state.open ? "on" : ""}`} />{statusText(lang, state)}</p>
                <ul className="hours">
                  {hours.map(h => (
                    <li key={h.dow} className={h.dow === today.dow ? "today" : ""}>
                      <span>{t.days[h.dow]}</span>
                      <span className="t">{hoursText(h, t.closed)}</span>
                      <span className="who"></span>
                    </li>
                  ))}
                </ul>
                {closures.length > 0 && <p className="muted small">{closures.map(c => `${c.day.split("-").reverse().join(". ")}: ${t.closed}${c.note ? ` (${c.note})` : ""}`).join(" · ")}</p>}
              </>}
              <h3>{x.contactTitle}</h3>
              <p><a href="tel:+38641971641">041 971 641</a><br /><a href={`mailto:${SHOP.email}`}>{SHOP.email}</a></p>
              <p><a href={SHOP.instagram}>Instagram</a> · <a href={SHOP.facebook}>Facebook</a></p>
            </div>
            <div className="vs-map">
              <iframe title={x.mapTitle} src={OSM} loading="lazy" />
              <a href="https://maps.google.com/?q=Poljanska+cesta+11,+1000+Ljubljana">{x.google} ↗</a>
            </div>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
