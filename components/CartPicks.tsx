"use client";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./cart";
import { Cover } from "./Cover";
import { isSigned } from "@/lib/signed";

/** Under the cart (Marc, 12 Dec): "Other comics you might like". 8 covers; a click opens the description and,
 *  at the bottom, Add to cart, without leaving the page. Chosen from what is in the cart: same author, then same
 *  kind and language, then our picks. */
export type Pick = { id: number; slug: string; title: string; author: string; price_cents: number; image_url: string; stock: number; lang: string; kind: string; featured: boolean; badge: string; text: string; ok: boolean };

const names = (a: string) => a.split(/,|&| in | and /).map(s => s.trim().toLowerCase()).filter(s => s.length > 3);

export function CartPicks({ lang, pool }: { lang: "sl" | "en"; pool: Pick[] }) {
  const sl = lang === "sl";
  const { items, add } = useCart();
  const [open, setOpen] = useState<number | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open !== null) panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [open]);
  if (!items.length) return null;
  const inCart = new Set(items.map(i => i.id));
  const authors = new Set(items.flatMap(i => names(i.author)));
  const cartBooks = pool.filter(p => inCart.has(p.id));
  const kinds = new Set(cartBooks.map(p => p.kind));
  const langs = new Set(cartBooks.map(p => p.lang));
  const why = (p: Pick): [number, string] => {
    const same = names(p.author).find(n => authors.has(n));
    if (same) return [3, sl ? `Istega avtorja: ${p.author}` : `Also by ${p.author}`];
    if (kinds.has(p.kind) && p.kind === "kids") return [2, sl ? "Še en strip za otroke" : "Another one for kids"];
    if (kinds.has(p.kind) && langs.has(p.lang)) return [2, p.lang === "sl" ? (sl ? "Še en strip v slovenščini" : "Another comic in Slovenian") : p.lang === "en" ? (sl ? "Tudi v angleščini, kot vaša izbira" : "In English, like your pick") : (sl ? "Podobno temu, kar ste izbrali" : "Close to what you picked")];
    if (p.featured) return [1, sl ? "Eden naših najljubših" : "One of our favourites"];
    return [0, sl ? "Priporočamo" : "We recommend it"];
  };
  const list = pool.filter(p => p.ok && !inCart.has(p.id) && p.stock > 0)
    .map(p => ({ p, w: why(p) }))
    .sort((a, b) => b.w[0] - a.w[0] || ((a.p.id * 7919) % 101) - ((b.p.id * 7919) % 101))
    .slice(0, 8);
  if (!list.length) return null;
  const fmt = (c: number) => new Intl.NumberFormat(sl ? "sl-SI" : "en-IE", { style: "currency", currency: "EUR" }).format(c / 100);
  const cur = list.find(x => x.p.id === open);
  return (
    <section className="cpk" aria-labelledby="cpk-h">
      <h2 id="cpk-h">{sl ? "Drugi stripi, ki bi vas utegnili zanimati" : "Other comics you might like"}</h2>
      <p className="cpk-lead">{sl ? "Kliknite na naslovnico in preberite, zakaj." : "Click a cover to see why."}</p>
      <div className="cpk-grid">
        {list.map(({ p }) => (
          <button key={p.id} className={`cpk-card${open === p.id ? " on" : ""}`} aria-expanded={open === p.id} aria-controls="cpk-panel"
            onClick={() => setOpen(open === p.id ? null : p.id)}>
            <Cover src={p.image_url} title={p.title} author={p.author} signedLabel={isSigned(p) ? (sl ? "Podpisano" : "Signed") : undefined} />
            <span className="t">{p.title}</span>
            <span className="pr">{fmt(p.price_cents)}</span>
          </button>
        ))}
      </div>
      {cur && (
        <div ref={panel} className="cpk-panel" id="cpk-panel" role="region" aria-label={cur.p.title}>
          <p className="cpk-why">{cur.w[1]}</p>
          <h3>{cur.p.title}</h3>
          <p className="cpk-who">{cur.p.author}</p>
          {cur.p.text && <p className="cpk-text">{cur.p.text}</p>}
          <div className="cpk-row">
            <b>{fmt(cur.p.price_cents)}</b>
            <button className="btn pink" onClick={() => {
              add({ id: cur.p.id, slug: cur.p.slug, title: cur.p.title, author: cur.p.author, price_cents: cur.p.price_cents, image_url: cur.p.image_url, max: cur.p.stock });
              setAdded(cur.p.id); setOpen(null); setTimeout(() => setAdded(null), 2500);
            }}>{sl ? "V košarico" : "Add to cart"}</button>
            <a className="cpk-more" href={`/${lang}/shop/${cur.p.slug}`}>{sl ? "Več o knjigi" : "More about it"} →</a>
          </div>
        </div>
      )}
      {added && <p className="cpk-added" role="status">✓ {sl ? "Dodano v košarico" : "Added to your cart"}</p>}
    </section>
  );
}
