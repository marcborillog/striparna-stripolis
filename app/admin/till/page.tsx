import Link from "next/link";
import { sql } from "@/lib/db";
import { euro, nowInLjubljana } from "@/lib/format";
import { cashNow } from "@/lib/finance";
import type { Product } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { Cover } from "@/components/Cover";
import { saveBalance, sellInShop, sellOther, undoSale } from "../actions";

export const dynamic = "force-dynamic";

type Sale = { id: number; payment: string; status: string; total_cents: number; time: string; title: string; qty: number };

export default async function Till({ searchParams }: { searchParams: Promise<{ q?: string; sold?: string; other?: string }> }) {
  const lang = await adminLang();
  const sl = lang === "sl";
  const { q = "", sold, other } = await searchParams;
  const like = `%${q.trim()}%`;
  const today = nowInLjubljana().date;
  const [products, sales] = await Promise.all([
    sql<Product[]>`select * from products
      where (${q.trim()} = '' or author ilike ${like} or title ilike ${like})
      order by (stock > 0) desc, featured desc, author, title limit ${q.trim() ? 60 : 24}`,
    sql<Sale[]>`select o.id, o.payment, o.status, o.total_cents, to_char(o.created_at at time zone 'Europe/Ljubljana', 'HH24:MI') as time,
        coalesce((select title from order_items where order_id = o.id limit 1), '') as title,
        coalesce((select qty from order_items where order_id = o.id limit 1), 1) as qty
      from orders o
      where (o.created_at at time zone 'Europe/Ljubljana')::date = ${today}::date and o.status <> 'cancelled' and o.status <> 'pending_payment'
      order by o.id desc`,
  ]);
  const cash = await cashNow();
  const expected = cash.expected;
  const shop = sales.filter(x => x.payment === "cash" || x.payment === "card");
  const web = sales.filter(x => !(x.payment === "cash" || x.payment === "card"));
  const sum = (xs: Sale[]) => xs.reduce((t, x) => t + x.total_cents, 0);
  const justSold = sold ? products.find(p => p.id === Number(sold)) : null;

  return (
    <AdminShell active="till">
      <h1>{sl ? "Blagajna" : "Till"}</h1>
      <p className="lead">{sl
        ? "Ko v štacuni kaj prodaš, ga poišči in klikni Gotovina ali Kartica. Zaloga na spletu se takoj zmanjša."
        : "When you sell something in the shop, find it and tap Cash or Card. Stock on the website goes down straight away."}</p>

      <p className="small muted" style={{ marginTop: -8 }}>{sl
        ? "To je samo naša evidenca. Davčni račun še naprej izdaj kot do zdaj (davčna blagajna)."
        : "Internal record only. Keep issuing the fiscal receipt as before (davčna blagajna)."}</p>

      <div className="kpis">
        <div className="kpi"><b>{euro(sum(shop), lang)}</b><span>{sl ? "danes v štacuni" : "in the shop today"} · {shop.length}</span></div>
        <div className="kpi"><b>{euro(sum(shop.filter(x => x.payment === "cash")), lang)}</b><span>{sl ? "gotovina" : "cash"}</span></div>
        <div className="kpi"><b>{euro(sum(shop.filter(x => x.payment === "card")), lang)}</b><span>{sl ? "kartica" : "card"}</span></div>
        <div className="kpi"><b>{euro(sum(web), lang)}</b><span>{sl ? "danes na spletu" : "online today"} · {web.length}</span></div>
      </div>

      {other && <p className="box" role="status" style={{ fontWeight: 600 }}>✓ {sl ? "Prodano" : "Sold"}</p>}
      {justSold && <p className="box" role="status" style={{ fontWeight: 600 }}>✓ {sl ? "Prodano" : "Sold"}: {justSold.title} · {sl ? "ostane" : "left"} {justSold.stock}</p>}

      <form style={{ display: "flex", gap: 8, margin: "4px 0 18px", flexWrap: "wrap" }}>
        <input className="ainput" name="q" defaultValue={q} placeholder={sl ? "Naslov ali avtor" : "Title or author"} style={{ maxWidth: 360 }} autoFocus />
        <button className="sbtn dark">{sl ? "Išči" : "Search"}</button>
        {q && <Link className="sbtn" href="/admin/till">×</Link>}
      </form>

      <form action={sellOther} className="box other-sale">
        <b>{sl ? "Druga prodaja (brez naslova)" : "Other sale (no title)"}</b>
        <input className="ainput" name="amount" inputMode="decimal" placeholder="0,00 €" required aria-label={sl ? "Znesek" : "Amount"} />
        <input className="ainput" name="note" placeholder={sl ? "Kaj? npr. razglednica, rabljen strip" : "What? e.g. postcard, used comic"} maxLength={200} />
        <button className="sbtn dark" name="pay" value="cash">{sl ? "Gotovina" : "Cash"}</button>
        <button className="sbtn" name="pay" value="card">{sl ? "Kartica" : "Card"}</button>
      </form>

      <div className="till">
        {products.map(p => (
          <div key={p.id} className={`tcard ${p.stock <= 0 ? "out" : ""}`}>
            <div className="thumb"><Cover src={p.image_url} title={p.title} author={p.author} /></div>
            <div className="tinfo">
              <b>{p.title}</b>
              <span className="muted small">{p.author}</span>
              <span className="small">{euro(p.price_cents, lang)} · {sl ? "na polici" : "in stock"}: <b className={p.stock <= 0 ? "out" : ""}>{p.stock}</b></span>
              <form action={sellInShop} style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="q" value={q} />
                <input className="ainput price-in" name="price" inputMode="decimal" placeholder={(p.price_cents / 100).toFixed(2).replace(".", ",")} aria-label={sl ? "Druga cena (popust)" : "Other price (discount)"} title={sl ? "Prazno = redna cena. Vpiši drugo ceno za popust." : "Empty = list price. Type another price for a discount."} />
                <button className="sbtn dark" name="pay" value="cash" disabled={p.stock <= 0}>{sl ? "Gotovina" : "Cash"}</button>
                <button className="sbtn" name="pay" value="card" disabled={p.stock <= 0}>{sl ? "Kartica" : "Card"}</button>
              </form>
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
              <span className="grow">{x.title}{x.qty > 1 ? ` ×${x.qty}` : ""}</span>
              <b>{euro(x.total_cents, lang)}</b>
              {inShop && <form action={undoSale}><input type="hidden" name="id" value={x.id} /><button className="sbtn" title={sl ? "Razveljavi in vrni na polico" : "Undo and put back on the shelf"}>{sl ? "Razveljavi" : "Undo"}</button></form>}
            </div>
          );
        })}
      </div>

      <h2 style={{ marginTop: 28 }}>{sl ? "Zapiranje: preštej blagajno" : "Closing: count the till"}</h2>
      <form action={saveBalance} className="box other-sale">
        <input type="hidden" name="kind" value="cash" />
        <input type="hidden" name="back" value="/admin/till" />
        <span className="grow small">
          {expected === null
            ? (sl ? "Prvič: preštej gotovino v blagajni in jo vpiši. Od tu naprej ti povem, koliko bi moralo biti." : "First time: count the cash in the till and enter it. From then on I tell you how much there should be.")
            : <>{sl ? "Moralo bi biti" : "There should be"} <b>{euro(expected, lang)}</b> <span className="muted">({sl ? "zadnje štetje" : "last count"} {cash.at}: {euro(cash.counted!, lang)} + {euro(cash.sales + cash.income, lang)} − {euro(cash.spent, lang)})</span></>}
        </span>
        <input className="ainput" name="amount" inputMode="decimal" placeholder={sl ? "Prešteto €" : "Counted €"} required aria-label={sl ? "Prešteta gotovina" : "Counted cash"} />
        <button className="sbtn dark">{sl ? "Shrani" : "Save"}</button>
      </form>
    </AdminShell>
  );
}
