"use client";
import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

/** Three home-page sections from the design prototype (Marc, 12 Dec): the shelf of spines, the Christmas gifts and Izar's corner.
 *  A click on a book opens it in a sheet (the cover morphs across where the browser can), with a link to its page. */
export type HBook = { id: number; slug: string; title: string; author: string; price: number; img: string; lang: string; kids: boolean; signed?: boolean; text: string };

const signedTag = (b: HBook, lang: string) => b.signed ? <span className="sticker signed">{lang === "sl" ? "Podpisano" : "Signed"}</span> : null;
const eur = (c: number, lang: string) => `${(c / 100).toFixed(c % 100 ? 2 : 0).replace(".", lang === "sl" ? "," : ".")} €`;
const size = (src: string, w: number) => (src.startsWith("/img/p/") ? `${src}${src.includes("?") ? "&" : "?"}w=${w}` : src);
// The browser's own page-morph (View Transitions); where it is missing, or motion is reduced, the change just happens.
function morph(fn: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) d.startViewTransition(() => flushSync(fn));
  else fn();
}

/** One opened book at a time, per section. */
function useSheet(lang: string): [(el: HTMLElement, b: HBook) => void, ReactNode] {
  const sl = lang === "sl";
  const [open, setOpen] = useState<HBook | null>(null);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && morph(() => setOpen(null));
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);
  const openFrom = (el: HTMLElement, b: HBook) => {
    el.style.viewTransitionName = "hb-open";
    morph(() => { el.style.viewTransitionName = ""; setOpen(b); });
  };
  const close = () => morph(() => setOpen(null));
  const sheet = open && (
    <div className="hb-sheet" role="dialog" aria-modal="true" aria-label={open.title} onClick={close}>
      <article onClick={e => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={size(open.img, 800)} alt={open.title} style={{ viewTransitionName: "hb-open" }} />
        <div>
          <p className="hb-who">{open.author}</p>
          <h3>{open.title}</h3>
          {open.text && <p>{open.text}{open.text.length >= 420 ? "…" : ""}</p>}
          <div className="hb-row">
            <b>{eur(open.price, lang)}</b>
            <a className="btn" href={`/${lang}/shop/${open.slug}`}>{sl ? "Na stran knjige" : "See the book"} →</a>
            <button className="hb-x" onClick={close} aria-label={sl ? "Zapri" : "Close"}>✕</button>
          </div>
        </div>
      </article>
    </div>
  );
  return [openFrom, sheet];
}

/** The shelf: spines side by side like in the shop; hover (or focus) pulls one out to show its cover. */
export function SpineShelf({ lang, books }: { lang: string; books: HBook[] }) {
  const sl = lang === "sl";
  const [openFrom, sheet] = useSheet(lang);
  if (!books.length) return null;
  return (
    <section className="band hb-shelf" id="polica">
      <div className="wrap">
        <div className="sec-head"><div><h2>{sl ? "Polica" : "The shelf"}</h2><p>{sl ? "Izvlecite knjigo s police. Vse, kar vidite, je v trgovini." : "Pull a book off the shelf. Everything you see is in the shop."}</p></div></div>
        <div className="hb-spines" role="list">
          {books.map(b => (
            <button key={b.id} role="listitem" className="hb-spine" onClick={e => openFrom(e.currentTarget, b)}
              aria-label={`${b.title}, ${b.author}, ${eur(b.price, lang)}`} style={{ ["--img" as string]: `url("${size(b.img, 400)}")` }}>
              <span className="edge" /><span className="face" /><span className="name">{b.title.split(":")[0]}</span>
            </button>
          ))}
        </div>
      </div>
      {sheet}
    </section>
  );
}

const CLASSICS = /Watchmen|Maus|Persepolis|Dark Knight|Akira|Bone|Calvin|Eternaut|Blacksad|Sandman|Uzumaki|Tintin|Asterix/i;

/** Christmas: days left, and gift ideas you can narrow down. Gone after Christmas Eve. */
export function XmasGifts({ lang, books }: { lang: string; books: HBook[] }) {
  const sl = lang === "sl";
  const [openFrom, sheet] = useSheet(lang);
  const [gift, setGift] = useState("all");
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => {
    const t = new Date(), eve = new Date(t.getFullYear(), 11, 24);
    setDays(Math.ceil((eve.getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 864e5));
  }, []);
  if (days !== null && (days < 0 || days > 40)) return null;
  type G = { k: string; label: string; f: (b: HBook) => boolean };
  const options: G[] = [
    { k: "all", label: sl ? "Vse" : "Everything", f: () => true },
    { k: "kids", label: sl ? "Za otroke" : "For kids", f: b => b.kids },
    { k: "sl", label: sl ? "Slovenski stripi" : "Slovenian comics", f: b => b.lang === "sl" && !b.kids },
    { k: "u20", label: sl ? "Do 20 €" : "Under €20", f: b => b.price <= 2000 },
    { k: "classic", label: sl ? "Klasike" : "Classics", f: b => CLASSICS.test(b.title) },
  ];
  const gifts = options.filter(g => g.k === "all" || books.some(g.f));
  const list = books.filter((gifts.find(g => g.k === gift) ?? gifts[0]).f).slice(0, 8);
  return (
    <section className="band hb-xmas" id="darila">
      <div className="wrap">
        <div className="hb-count" aria-live="polite">
          <b>{days ?? "–"}</b>
          <span>{days === 0 ? (sl ? "Danes je sveti večer" : "It's Christmas Eve") : sl ? (days === 1 ? "dan do božiča" : days === 2 ? "dneva do božiča" : days === 3 || days === 4 ? "dnevi do božiča" : "dni do božiča") : days === 1 ? "day to Christmas" : "days to Christmas"}</span>
        </div>
        <div>
          <h2>{sl ? "Še je čas, da najdete popolno darilo" : "There's still time to find the perfect gift"}</h2>
          <div className="hb-chips" role="group" aria-label={sl ? "Izberite darilo" : "Pick a gift"}>
            {gifts.map(g => (
              <button key={g.k} aria-pressed={gift === g.k} className={gift === g.k ? "on" : ""} onClick={() => morph(() => setGift(g.k))}>{g.label}</button>
            ))}
          </div>
          <div className="hb-grid">
            {list.map(b => (
              <button key={b.id} className="hb-card" onClick={e => openFrom(e.currentTarget, b)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {signedTag(b, lang)}
                <img src={size(b.img, 400)} alt="" loading="lazy" />
                <span className="t">{b.title}</span>
                <span className="p">{eur(b.price, lang)}</span>
              </button>
            ))}
          </div>
          <p style={{ marginTop: 24 }}><a className="link-arrow" href={`/${lang}/darila`}>{sl ? "Vse ideje za darila" : "All gift ideas"} →</a></p>
        </div>
      </div>
      {sheet}
    </section>
  );
}

/** Izar's corner: his own books. (His drawing goes here once he sends the original and says yes.) */
export function IzarCorner({ lang, books }: { lang: string; books: HBook[] }) {
  const sl = lang === "sl";
  const [openFrom, sheet] = useSheet(lang);
  if (!books.length) return null;
  const [lead, ...rest] = books;
  return (
    <section className="band hb-izar" id="izar">
      <div className="wrap">
        <button className="hb-lead" onClick={e => openFrom(e.currentTarget, lead)} aria-label={`${lead.title}, ${eur(lead.price, lang)}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {signedTag(lead, lang)}
          <img src={size(lead.img, 800)} alt="" loading="lazy" />
        </button>
        <div>
          <h2>{sl ? "Izarjev kotiček" : "Izar's corner"}</h2>
          <p>{sl ? "Izar Lunaček riše stripe in vodi Striparno Stripolis. Tukaj so njegove knjige. Vse so podpisane, če želite, pa vam Izar napiše tudi osebno posvetilo." : "Izar Lunaček draws comics and runs Striparna Stripolis. These are his books. Every copy comes signed, and if you like, Izar will write you a personal dedication."}</p>
          <ul className="hb-izb">
            {[lead, ...rest].map(b => (
              <li key={b.id}><button onClick={e => openFrom(e.currentTarget, b)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {signedTag(b, lang)}<img src={size(b.img, 400)} alt="" loading="lazy" /><span>{b.title.split(":")[0]}</span><i>{eur(b.price, lang)}</i>
              </button></li>
            ))}
          </ul>
        </div>
      </div>
      {sheet}
    </section>
  );
}
