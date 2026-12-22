import Link from "next/link";
import { sql } from "@/lib/db";
import { releaseStaleCheckouts } from "@/lib/orders";
import { euro, nowInLjubljana } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { Cover } from "@/components/Cover";
import { sellCart, sellOther, undoSale } from "../actions";
import { OtherSale } from "@/components/OtherSale";
import { AddToCart, TillCart } from "@/components/TillCart";

export const dynamic = "force-dynamic";

type Sale = { id: number; payment: string; status: string; total_cents: number; time: string; title: string; qty: number; n: number };

export default async function Till({ searchParams }: { searchParams: Promise<{ q?: string; sold?: string; short?: string; other?: string; cart?: string; cartshort?: string }> }) {
  const lang = await adminLang();
  const sl = lang === "sl";
  const { q = "", sold, short, other, cart, cartshort } = await searchParams;
  await releaseStaleCheckouts().catch(() => {});
  const like = `%${q.trim()}%`;
  const today = nowInLjubljana().date;
  const [products, sales, held, drinks] = await Promise.all([
    sql<Product[]>`select * from products
      where kind <> 'drink' and (${q.trim()} = '' or author ilike ${like} or title ilike ${like} or isbn = ${q.trim()})
      order by (stock > 0) desc, featured desc, author, title limit ${q.trim() ? 60 : 24}`,
    sql<Sale[]>`select o.id, o.payment, o.status, o.total_cents, to_char(o.created_at at time zone 'Europe/Ljubljana', 'HH24:MI') as time,
        coalesce((select title from order_items where order_id = o.id limit 1), '') as title,
        coalesce((select qty from order_items where order_id = o.id limit 1), 1) as qty,
        (select count(*)::int from order_items where order_id = o.id) as n
      from orders o
      where (o.created_at at time zone 'Europe/Ljubljana')::date = ${today}::date and o.status <> 'cancelled' and o.status <> 'pending_payment'
      order by o.id desc`,
    // Copies held right now by someone paying online (released after 30 minutes if they don't pay).
    sql<{ product_id: number; qty: number }[]>`select oi.product_id, sum(oi.qty)::int as qty from order_items oi join orders o on o.id = oi.order_id
      where o.status = 'pending_payment' and o.stock_taken and oi.product_id is not null group by oi.product_id`,
    // Drinks (Marc, 22 Dec 2026): always at hand, above the comics.
    sql<Product[]>`select * from products where kind = 'drink' and min_stock >= 0 order by title`,
  ]);
  const heldFor = (id: number) => held.find(h => h.product_id === id)?.qty ?? 0;
  const shop = sales.filter(x => x.payment === "cash" || x.payment === "card");
  const web = sales.filter(x => !(x.payment === "cash" || x.payment === "card"));
  const sum = (xs: Sale[]) => xs.reduce((t, x) => t + x.total_cents, 0);
  const justSold = sold ? products.find(p => p.id === Number(sold)) : null;
  const notSold = short ? products.find(p => p.id === Number(short)) : null;

  return (
    <AdminShell active="till">
      <div className="till-head">
        <h1>{sl ? "Blagajna" : "Till"}</h1>
        <OtherSale key={other || "x"} sl={sl} action={sellOther} />
      </div>
      <p className="lead">{sl
        ? "Ko v štacuni kaj prodaš, poišči strip in klikni »V košarico« (lahko jih dodaš več). Nato v košarici spodaj desno klikni Gotovina ali Kartica. Zaloga na spletu se takoj zmanjša."
        : "When you sell something in the shop, find the comic and tap “Add to cart” (add as many as they buy). Then tap Cash or Card in the cart at the bottom right. Stock on the website goes down straight away."}</p>

      <p className="small muted" style={{ marginTop: -8 }}>{sl
        ? "To je samo naša evidenca. Davčni račun še naprej izdaj kot do zdaj (davčna blagajna)."
        : "Internal record only. Keep issuing the fiscal receipt as before (davčna blagajna)."}</p>

      <div className="kpis">
        <div className="kpi"><b>{euro(sum(shop), lang)}</b><span>{sl ? "danes v štacuni" : "in the shop today"} · {shop.length}</span></div>
        <div className="kpi"><b>{euro(sum(shop.filter(x => x.payment === "cash")), lang)}</b><span>{sl ? "gotovina" : "cash"}</span></div>
        <div className="kpi"><b>{euro(sum(shop.filter(x => x.payment === "card")), lang)}</b><span>{sl ? "kartica" : "card"}</span></div>
        <div className="kpi"><b>{euro(sum(web), lang)}</b><span>{sl ? "danes na spletu" : "online today"} · {web.length}</span></div>
      </div>

      {other && (() => { const o = sales.find(x => x.id === Number(other)); return o ? <p className="box" role="status" style={{ fontWeight: 600 }}>✓ {sl ? "Prodano" : "Sold"}: {o.title} · {euro(o.total_cents, lang)} · {o.payment === "card" ? (sl ? "kartica" : "card") : (sl ? "gotovina" : "cash")}</p> : null; })()}

      {cart && (() => { const o = sales.find(x => x.id === Number(cart)); return o ? <p className="box" role="status" style={{ fontWeight: 600 }}>✓ {sl ? "Prodano" : "Sold"}: {o.n > 1 ? `${o.n} ${sl ? "naslovi" : "titles"}` : o.title} · {euro(o.total_cents, lang)} · {o.payment === "card" ? (sl ? "kartica" : "card") : (sl ? "gotovina" : "cash")}</p> : null; })()}

      {cartshort !== undefined && <p className="box warns" role="alert" style={{ fontWeight: 600 }}>✗ {sl ? "Ni prodano" : "Not sold"}{cartshort ? `: ${cartshort}` : ""}. {sl ? "Po sistemu ni več izvoda (morda ga nekdo ravno plačuje na spletu). Odstrani ga iz košarice in preveri zalogo." : "The system has no copy left (someone may be paying for it online right now). Take it out of the cart and check the stock."}</p>}

      {justSold && <p className="box" role="status" style={{ fontWeight: 600 }}>✓ {sl ? "Prodano" : "Sold"}: {justSold.title} · {sl ? "ostane" : "left"} {justSold.stock}</p>}

      {notSold && <p className="box warns" role="alert" style={{ fontWeight: 600 }}>✗ {sl ? "Ni prodano" : "Not sold"}: {notSold.title}. {sl ? "Po sistemu ni več izvoda (morda ga nekdo ravno plačuje na spletu). Preverite zalogo." : "The system has no copy left (someone may be paying for it online right now). Check the stock."}</p>}

      <form style={{ display: "flex", gap: 8, margin: "4px 0 18px", flexWrap: "wrap" }}>
        <input className="ainput" name="q" defaultValue={q} placeholder={sl ? "Naslov ali avtor" : "Title or author"} style={{ maxWidth: 360 }} autoFocus />
        <button className="sbtn dark">{sl ? "Išči" : "Search"}</button>
        {q && <Link className="sbtn" href="/admin/till">×</Link>}
      </form>

      {drinks.length > 0 && (
        <div className="till-drinks">
          <b className="small">{sl ? "Pijača" : "Drinks"}</b>
          {drinks.map(d => (
            <div key={d.id} className={`tdrink ${!d.poured && d.stock <= 0 ? "out" : ""}`}>
              <span><b>{d.title}</b> <span className="muted small">{euro(d.price_cents, lang)}{d.poured ? "" : ` · ${d.stock}`}</span></span>
              <AddToCart id={d.id} title={d.title} price={d.price_cents} stock={d.poured ? 99 : d.stock} sl={sl} />
            </div>
          ))}
        </div>
      )}

      <div className="till">
        {products.map(p => (
          <div key={p.id} className={`tcard ${p.stock <= 0 ? "out" : ""}`}>
            <div className="thumb"><Cover src={p.image_url} title={p.title} author={p.author} /></div>
            <div className="tinfo">
              <b>{p.title}</b>
              <span className="muted small">{p.author}</span>
              <span className="small">{euro(p.price_cents, lang)} · {sl ? "na polici" : "in stock"}: <b className={p.stock <= 0 ? "out" : ""}>{p.stock}</b>{heldFor(p.id) > 0 && <> · {heldFor(p.id)} {sl ? "v spletnem plačilu" : "being paid online"}</>}</span>
              <AddToCart id={p.id} title={p.author ? `${p.title} · ${p.author}` : p.title} price={p.price_cents} stock={p.stock} sl={sl} />
            </div>
          </div>
        ))}
        {products.length === 0 && <p className="muted">{sl ? "Ni zadetkov. Dodaj naslov v Zalogi." : "No match. Add the title under Inventory."}</p>}
      </div>

      <h2 style={{ marginTop: 28 }}>{sl ? "Današnja prodaja" : "Today's sales"}</h2>
      <div className="box ledger">
        {sales.length === 0 && <p className="muted" style={{ margin: 0 }}>{sl ? "Danes še nič." : "Nothing yet today."}</p>}
        {sales.map(x => {
          const inShop = x.payment === "cash" || x.payment === "card";
          return (
            <div className="li" key={x.id}>
              <span className="muted small" style={{ minWidth: 42 }}>{x.time}</span>
              <span className="tag">{inShop ? (x.payment === "cash" ? (sl ? "gotovina" : "cash") : (sl ? "kartica" : "card")) : (sl ? "splet" : "web")}</span>
              <span className="grow">{x.title}{x.n === 1 && x.qty > 1 ? ` ×${x.qty}` : ""}{x.n > 1 ? ` + ${x.n - 1} ${sl ? "več" : "more"}` : ""}</span>
              <b>{euro(x.total_cents, lang)}</b>
              {inShop && <form action={undoSale}><input type="hidden" name="id" value={x.id} /><button className="sbtn" data-confirm={sl ? "Razveljavim to prodajo? Izvodi gredo nazaj na polico." : "Undo this sale? The copies go back on the shelf."} title={sl ? "Razveljavi in vrni na polico" : "Undo and put back on the shelf"}>{sl ? "Razveljavi" : "Undo"}</button></form>}
            </div>
          );
        })}
      </div>

      <TillCart sl={sl} action={sellCart} done={cart} />
    </AdminShell>
  );
}
