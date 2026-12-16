"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "./cart";
import { Cover } from "./Cover";
import { CartPicks, type Pick } from "./CartPicks";
import type { CartPicksTexts } from "@/lib/content/home";
import { COUNTRIES, DEFAULT_G, countryName, parcelGrams, postage } from "@/lib/shipping";

export function CartView({ lang, t, stripe, weights, pickupOnly = [], picks = [], picksTexts }: { lang: "sl" | "en"; t: Record<string, string>; stripe: boolean; weights: Record<number, number>; pickupOnly?: number[]; picks?: Pick[]; picksTexts?: CartPicksTexts }) {
  const { items, setQty, clear } = useCart();
  const router = useRouter();
  const [ship, setShip] = useState<"pickup" | "post">("pickup");
  const [country, setCountry] = useState("SI");
  // Something too heavy to post (Marc, 16 Dec: the stone relief) → the whole order is picked up in the shop.
  const heavy = items.filter(i => pickupOnly.includes(i.id));
  useEffect(() => { if (heavy.length) setShip("pickup"); }, [heavy.length]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [nl, setNl] = useState(false);
  const [nlComics, setNlComics] = useState(true);
  const [nlEvents, setNlEvents] = useState(true);
  const [nlKids, setNlKids] = useState(false);
  const [nlLang, setNlLang] = useState<"sl" | "en">(lang);
  const kidsOk = nlLang === "sl";
  const fmt = (c: number) => new Intl.NumberFormat(lang === "sl" ? "sl-SI" : "en-IE", { style: "currency", currency: "EUR" }).format(c / 100);
  const sub = items.reduce((s, i) => s + i.price_cents * i.qty, 0);
  const grams = parcelGrams(items.map(i => ({ grams: weights[i.id] || DEFAULT_G, qty: i.qty })));
  const postCents = ship === "post" ? postage(country, grams) : 0;
  const total = sub + (postCents || 0);
  const kg = (grams / 1000).toLocaleString(lang === "sl" ? "sl-SI" : "en-GB", { maximumFractionDigits: 1 });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lang, shipping: ship, items: items.map(i => ({ id: i.id, qty: i.qty })),
        name: f.get("name"), email: f.get("email"), phone: f.get("phone"), street: f.get("street"), postcode: f.get("postcode"), city: f.get("city"), country: f.get("country"), note: f.get("note"),
        newsletter: nl && (nlComics || nlEvents || (kidsOk && nlKids)) ? { comics: nlComics, events: nlEvents, kids: kidsOk && nlKids, lang: nlLang } : null,
      }),
    }).then(r => r.json()).catch(() => ({ error: "network" }));
    if (res.url) { window.location.href = res.url; return; }
    if (res.id) { clear(); router.push(`/${lang}/thanks?order=${res.id}`); return; }
    if (res.stock) setQty(res.stock.id, res.stock.left);
    setBusy(false);
    setError(res.error || "error");
  }

  if (!items.length) {
    return (
      <div>
        <h1>{t.cartTitle}</h1>
        <p style={{ margin: "18px 0 24px" }}>{t.cartEmpty}</p>
        <Link className="btn" href={`/${lang}/shop`}>{t.shopCta} →</Link>
      </div>
    );
  }
  return (
    <div className="cart-grid">
      <div>
        <h1 style={{ marginBottom: 18 }}>{t.cartTitle}</h1>
        {items.map(i => (
          <div className="line" key={i.id}>
            <Cover src={i.image_url} title={i.title} author={i.author} />
            <div>
              <div className="muted small">{i.author}</div>
              <Link href={`/${lang}/shop/${i.slug}`} style={{ fontWeight: 700, textDecoration: "none" }}>{i.title}</Link>
              <div style={{ marginTop: 8 }}>
                <span className="qty">
                  <button aria-label="−" onClick={() => setQty(i.id, i.qty - 1)}>−</button>
                  <span>{i.qty}</span>
                  <button aria-label="+" onClick={() => setQty(i.id, i.qty + 1)}>+</button>
                </span>
              </div>
            </div>
            <span className="price">{fmt(i.price_cents * i.qty)}</span>
          </div>
        ))}
        <CartPicks lang={lang} pool={picks} texts={picksTexts} />
      </div>
      <form className="panel" onSubmit={submit}>
        <fieldset style={{ border: 0, padding: 0, margin: "0 0 12px" }}>
          <legend style={{ fontWeight: 700, marginBottom: 8 }}>{t.shipping}</legend>
          <label className="radio"><input type="radio" name="ship" checked={ship === "pickup"} onChange={() => setShip("pickup")} />{t.pickup}</label>
          <label className="radio" style={heavy.length ? { opacity: .45 } : undefined}><input type="radio" name="ship" checked={ship === "post"} disabled={heavy.length > 0} onChange={() => setShip("post")} />{t.post}</label>
          {heavy.length > 0 && <p className="small warn-heavy">{lang === "sl"
            ? <>⚠ <b>{heavy.map(h => h.title).join(", ")}</b> je pretežak za pošiljanje, zato to naročilo prevzameš v štacuni (Poljanska 11, Ljubljana).</>
            : <>⚠ <b>{heavy.map(h => h.title).join(", ")}</b> is too heavy to post, so this order is pickup only, at the shop (Poljanska 11, Ljubljana).</>}</p>}
        </fieldset>
        <div className="field"><label htmlFor="c-name">{t.name}</label><input className="input" id="c-name" name="name" required autoComplete="name" /></div>
        <div className="field"><label htmlFor="c-email">{t.email}</label><input className="input" id="c-email" name="email" type="email" required autoComplete="email" /></div>
        <div className="field"><label htmlFor="c-phone">{ship === "post" ? t.phoneReq : t.phone}</label><input className="input" id="c-phone" name="phone" type="tel" required={ship === "post"} autoComplete="tel" /></div>
        {ship === "post" && <>
          <div className="field"><label htmlFor="c-street">{t.street}</label><input className="input" id="c-street" name="street" required minLength={3} autoComplete="address-line1" /></div>
          <div className="addr-row">
            <div className="field"><label htmlFor="c-zip">{t.postcode}</label><input className="input" id="c-zip" name="postcode" required inputMode="numeric" pattern="[A-Za-z0-9 \-]{3,10}" autoComplete="postal-code" /></div>
            <div className="field"><label htmlFor="c-city">{t.city}</label><input className="input" id="c-city" name="city" required autoComplete="address-level2" /></div>
          </div>
          <div className="field"><label htmlFor="c-country">{t.country}</label>
            <select className="input" id="c-country" name="country" required value={country} onChange={e => setCountry(e.target.value)} autoComplete="country">
              {[COUNTRIES[0], ...COUNTRIES.slice(1).sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang), lang))].map(c => <option key={c} value={c}>{countryName(c, lang)}</option>)}
            </select>
            <p className="muted small" style={{ marginTop: 6 }}>{t.otherCountry}</p>
          </div>
        </>}
        <div className="field"><label htmlFor="c-note">{t.note}</label><input className="input" id="c-note" name="note" /></div>
        <div className="nl-opt">
          <label className="check"><input type="checkbox" checked={nl} onChange={e => setNl(e.target.checked)} />{t.nlAsk}</label>
          <p className="muted small nl-sub">{t.nlSub}</p>
          {nl && <div className="nl-more">
            <p className="small" style={{ fontWeight: 700 }}>{t.nlWhat}</p>
            <label className="check"><input type="checkbox" checked={nlComics} onChange={e => setNlComics(e.target.checked)} />{t.nlComics}</label>
            {kidsOk && <label className="check"><input type="checkbox" checked={nlKids} onChange={e => setNlKids(e.target.checked)} />{t.nlKids}</label>}
            <label className="check"><input type="checkbox" checked={nlEvents} onChange={e => setNlEvents(e.target.checked)} />{t.nlEvents}</label>
            <label className="small" htmlFor="c-nl-lang" style={{ fontWeight: 700, display: "block", marginTop: 8 }}>{t.nlLang}</label>
            <select className="input" id="c-nl-lang" name="nl_lang" value={nlLang} onChange={e => setNlLang(e.target.value === "en" ? "en" : "sl")}>
              <option value="sl">Slovenščina</option>
              <option value="en">English</option>
            </select>
            <p className="muted small" style={{ marginTop: 6 }}>{t.nlNote}</p>
          </div>}
        </div>
        {ship === "post" && <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 8 }}><span>{t.postage} ({countryName(country, lang)}, ~{kg} kg)</span><span>{postCents === null ? "—" : fmt(postCents)}</span></div>}
        {ship === "post" && postCents === null && <p className="err">{t.tooHeavy}</p>}
        <div className="total"><span>{t.subtotal}</span><span>{fmt(total)}</span></div>
        <button className="btn pink block" disabled={busy || (ship === "post" && postCents === null)}>{stripe ? t.payOnline : t.placeOrder} →</button>
        {!stripe && <p className="muted small" style={{ marginTop: 12 }}>{ship === "post" ? t.postNote : t.payLaterNote}</p>}
        {error && <p className="err">{error}</p>}
      </form>
    </div>
  );
}
