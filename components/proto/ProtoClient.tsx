"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

export type PBook = {
  id: number; slug: string; title: string; author: string; price: number; img: string; lang: string;
  kids: boolean; adult: boolean; first: boolean; house: boolean; izar: boolean; pub: string; text: string;
};

const eur = (c: number) => `${(c / 100).toFixed(c % 100 ? 2 : 0).replace(".", ",")} €`;
const size = (src: string, w: number) => (src.startsWith("/img/p/") ? `${src}${src.includes("?") ? "&" : "?"}w=${w}` : src);
// The browser's own page-morph (View Transitions); where it is missing, the change just happens.
function morph(fn: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) d.startViewTransition(() => flushSync(fn));
  else fn();
}

export function ProtoClient({ lang, books, izar }: { lang: string; books: PBook[]; izar: Record<string, string> }) {
  const sl = lang === "sl";
  const [open, setOpen] = useState<PBook | null>(null);
  const [gift, setGift] = useState("all");
  const [days, setDays] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // The clicked cover becomes the opened one: same name before and after, so the browser morphs it across.
  const openFrom = (el: HTMLElement, b: PBook) => {
    el.style.viewTransitionName = "opened";
    morph(() => { el.style.viewTransitionName = ""; setOpen(b); });
  };

  // Panels and rows slide in as they reach the screen.
  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add("in")), { rootMargin: "0px 0px -12% 0px" });
    root.current?.querySelectorAll(".rv").forEach(el => io.observe(el));
    const t = new Date(); const xmas = new Date(t.getFullYear(), 11, 24);
    setDays(Math.max(0, Math.ceil((xmas.getTime() - t.getTime()) / 864e5)));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && morph(() => setOpen(null));
    addEventListener("keydown", esc);
    return () => { io.disconnect(); removeEventListener("keydown", esc); };
  }, []);

  // The shelf: standalones and first volumes, nothing erotic (Marc's rules), spines side by side like the real shelf.
  const shelf = useMemo(() => books.filter(b => b.first && !b.adult).slice(0, 40), [books]);
  const ticker = useMemo(() => shelf.slice(0, 16).map(b => b.title.split(":")[0]), [shelf]);
  const gifts: { k: string; label: string; f: (b: PBook) => boolean }[] = [
    { k: "all", label: sl ? "Vse" : "Everything", f: () => true },
    { k: "kids", label: sl ? "Za otroke" : "For kids", f: b => b.kids },
    { k: "sl", label: sl ? "Slovenski stripi" : "Slovenian comics", f: b => b.lang === "sl" && !b.kids },
    { k: "u20", label: sl ? "Do 20 €" : "Under 20 €", f: b => b.price <= 2000 },
    { k: "classic", label: sl ? "Klasike" : "Classics", f: b => /Watchmen|Maus|Persepolis|Dark Knight|Akira|Bone|Calvin|Eternaut|Blacksad|Sandman|Uzumaki/i.test(b.title) },
  ];
  const giftList = books.filter(b => b.first && !b.adult).filter(gifts.find(g => g.k === gift)!.f).slice(0, 12);
  const izarBooks = books.filter(b => b.izar);

  return (
    <div ref={root}>
      <div className="px-ticker" aria-hidden="true"><div>{[...ticker, ...ticker].map((t, i) => <span key={i}>{t}</span>)}</div></div>

      {/* 2. The shelf: spines you pull out */}
      <section id="polica" className="xband">
        <div className="head rv"><h2>{sl ? "Polica" : "The shelf"}</h2><p>{sl ? "Izvlecite knjigo s police. Vse, kar vidite, je v trgovini." : "Pull a book off the shelf. Everything you see is in the shop."}</p></div>
        <div className="spines" role="list">
          {shelf.map(b => (
            <button key={b.id} role="listitem" className="spine" onClick={e => openFrom(e.currentTarget, b)} aria-label={`${b.title}, ${b.author}, ${eur(b.price)}`}
              style={{ ["--img" as string]: `url("${size(b.img, 400)}")`}}>
              <span className="edge" /><span className="face" /><span className="name">{b.title.split(":")[0]}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Christmas, counted down */}
      <section id="darila" className="xband xmas">
        <div className="xcount rv">
          <b>{days ?? "–"}</b>
          <span>{sl ? "dni do božiča" : "days to Christmas"}</span>
        </div>
        <div className="rv">
          <h2>{sl ? "Darilo, ki ga ne bodo odvili dvakrat" : "A present nobody else will give"}</h2>
          <div className="xchips" role="tablist">
            {gifts.map(g => (
              <button key={g.k} role="tab" aria-selected={gift === g.k} className={gift === g.k ? "on" : ""} onClick={() => morph(() => setGift(g.k))}>{g.label}</button>
            ))}
          </div>
          <div className="xgrid">
            {giftList.map(b => (
              <button key={b.id} className="xcard" onClick={e => openFrom(e.currentTarget, b)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={size(b.img, 400)} alt="" loading="lazy" />
                <span className="t">{b.title}</span>
                <span className="p">{eur(b.price)}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Izar's corner: his drawings and his books */}
      <section id="izar" className="xband xizar">
        <figure className="rv">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={izar.ship} alt={sl ? "Risba Izarja Lunačka: ladja duhov" : "Drawing by Izar Lunaček: the ghost ship"} referrerPolicy="no-referrer" />
        </figure>
        <div className="rv">
          <h2>{sl ? "Izarjev kotiček" : "Izar's corner"}</h2>
          <p>{sl ? "Izar Lunaček riše stripe, vodi štacuno in izbira, kaj pride na polico. Tukaj so njegove knjige." : "Izar Lunaček draws comics, runs the shop and picks what goes on the shelf. These are his books."}</p>
          <ul className="izb">
            {izarBooks.map(b => (
              <li key={b.id}><button onClick={e => openFrom(e.currentTarget, b)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={size(b.img, 400)} alt="" loading="lazy" /><span>{b.title.split(":")[0]}</span><i>{eur(b.price)}</i>
              </button></li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Visit */}
      <section id="obisk" className="xband xvisit">
        <div className="rv">
          <h2>Poljanska 11</h2>
          <p>{sl ? "Pridite brskat, rezervirajte na spletu in prevzemite v trgovini, ali pa naročite po pošti." : "Come and browse, reserve online and pick up in the shop, or order by post."}</p>
          <a className="pbtn" href="https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana">{sl ? "Pot do nas" : "Directions"} →</a>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="rv" src={izar.wide} alt={sl ? "Risba Izarja Lunačka" : "Drawing by Izar Lunaček"} referrerPolicy="no-referrer" />
      </section>

      <footer className="px-foot">
        <span>Striparna Stripolis · Poljanska cesta 11, 1000 Ljubljana</span>
        <span>{sl ? "Prototip oblikovanja, ni javna stran" : "Design prototype, not a public page"}</span>
      </footer>

      {/* The book, opened: the cover morphs from wherever it was clicked */}
      {open && (
        <div className="sheet" role="dialog" aria-modal="true" aria-label={open.title} onClick={() => morph(() => setOpen(null))}>
          <article onClick={e => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={size(open.img, 800)} alt={open.title} style={{ viewTransitionName: "opened" }} />
            <div>
              <p className="xkick">{open.author}</p>
              <h3>{open.title}</h3>
              <p>{open.text}{open.text.length >= 420 ? "…" : ""}</p>
              <div className="row">
                <b>{eur(open.price)}</b>
                <a className="pbtn" href={`/${lang}/shop/${open.slug}`}>{sl ? "V košarico" : "Add to cart"} →</a>
                <button className="x" onClick={() => morph(() => setOpen(null))} aria-label={sl ? "Zapri" : "Close"}>✕</button>
              </div>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
