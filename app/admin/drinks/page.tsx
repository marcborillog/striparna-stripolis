import { sql } from "@/lib/db";
import { euro } from "@/lib/format";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { addDrink, buyDrink, editDrink, deleteDrink } from "../actions";

export const dynamic = "force-dynamic";

/* Drinks (Marc, 22 Dec 2026): stock like the comics. What we paid gives a cost per unit; only the ones sold count as
   a cost in the month ("what the material cost us" on Finances). What's left on the shelf waits for the next event.
   A drink taken off the list after it was sold keeps its row for those sales (min_stock = -1 hides it). */
type D = { id: number; title: string; price_cents: number; stock: number; cost_cents: number | null; sold: number };

const T = {
  sl: {
    title: "Stroški", lead: "Pijača je zaloga kot stripi. Ko jo kupiš, vpiši koliko enot in koliko je stalo vse skupaj: sistem izračuna ceno na enoto. Prodaš jo v Prodaji. Kot strošek meseca šteje samo prodana pijača; kar ostane, počaka na naslednji dogodek.",
    name: "Pijača", price: "Prodajna cena", stock: "Na zalogi", cost: "Stane nas", margin: "Zaslužek na enoto", sold: "Prodano",
    buy: "Kupili smo", units: "Enot", paid: "Plačano skupaj (€)", add: "Dodaj", newT: "Nova pijača", newHint: "Npr. Pivo 0,5 l · 3 €. Prvi nakup lahko vpišeš takoj ali pozneje.",
    edit: "Popravi", save: "Shrani", del: "Odstrani", delQ: "Odstranim to pijačo iz seznama?", none: "Še ni nobene pijače. Dodaj prvo spodaj.",
    err: "Manjka ime, cena ali število enot in znesek.", ok: "Zaloga posodobljena.", unknown: "ni znano", count: "Popravi zalogo (štetje)",
  },
  en: {
    title: "Expenses", lead: "Drinks are stock, like the comics. When you buy some, enter how many units and what they cost in total: the system works out the cost per unit. Sell them on the Sell page. Only the drinks sold count as a cost in the month; what's left waits for the next event.",
    name: "Drink", price: "Sale price", stock: "In stock", cost: "Costs us", margin: "Profit per unit", sold: "Sold",
    buy: "We bought", units: "Units", paid: "Paid in total (€)", add: "Add", newT: "New drink", newHint: "E.g. Beer 0.5 l · €3. Enter the first purchase now or later.",
    edit: "Edit", save: "Save", del: "Remove", delQ: "Remove this drink from the list?", none: "No drinks yet. Add the first one below.",
    err: "A name, a price, or the units and amount are missing.", ok: "Stock updated.", unknown: "unknown", count: "Correct the stock (count)",
  },
};

export default async function Drinks({ searchParams }: { searchParams: Promise<{ err?: string; ok?: string }> }) {
  const lang = await adminLang();
  const t = T[lang];
  const sp = await searchParams;
  const drinks = await sql<D[]>`select p.id, p.title, p.price_cents, p.stock, p.cost_cents,
      coalesce((select sum(oi.qty) from order_items oi join orders o on o.id = oi.order_id where oi.product_id = p.id and o.status = 'done'), 0)::int as sold
    from products p where p.kind = 'drink' and p.min_stock >= 0 order by p.title`;
  const e = (c: number) => euro(c, lang);
  return (
    <AdminShell active="drinks">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      {sp.err && <p className="box warns" role="alert">{t.err}</p>}
      {sp.ok && <p className="box" role="status" style={{ fontWeight: 600 }}>✓ {t.ok}</p>}

      <div className="drinks">
        {drinks.length === 0 && <p className="muted">{t.none}</p>}
        {drinks.map(d => (
          <div className="box drink" key={d.id}>
            <div className="drink-top">
              <b className="drink-name">{d.title}</b>
              <span>{t.price} <b>{e(d.price_cents)}</b></span>
              <span>{t.stock} <b className={d.stock <= 0 ? "out" : ""}>{d.stock}</b></span>
              <span>{t.cost} <b>{d.cost_cents !== null ? e(d.cost_cents) : t.unknown}</b></span>
              {d.cost_cents !== null && <span>{t.margin} <b>{e(d.price_cents - d.cost_cents)}</b></span>}
              <span className="muted">{t.sold} {d.sold}</span>
            </div>
            <form action={buyDrink} className="drink-buy">
              <input type="hidden" name="id" value={d.id} />
              <b className="small">{t.buy}</b>
              <label className="small">{t.units}<input className="ainput" name="units" type="number" min="1" max="9999" required /></label>
              <label className="small">{t.paid}<input className="ainput" name="paid" inputMode="decimal" placeholder="0,00" required /></label>
              <button className="sbtn dark">{t.add}</button>
            </form>
            <details className="drink-edit">
              <summary className="small">{t.edit}</summary>
              <form action={editDrink} className="drink-buy">
                <input type="hidden" name="id" value={d.id} />
                <label className="small">{t.price}<input className="ainput" name="price" inputMode="decimal" defaultValue={(d.price_cents / 100).toFixed(2).replace(".", ",")} /></label>
                <label className="small">{t.count}<input className="ainput" name="stock" type="number" min="0" max="9999" placeholder={String(d.stock)} /></label>
                <button className="sbtn dark">{t.save}</button>
              </form>
              <form action={deleteDrink} style={{ marginTop: 8 }}>
                <input type="hidden" name="id" value={d.id} />
                <button className="sbtn" data-confirm={t.delQ}>{t.del}</button>
              </form>
            </details>
          </div>
        ))}
      </div>

      <h2 style={{ marginTop: 28 }}>{t.newT}</h2>
      <form action={addDrink} className="box drink-new">
        <p className="small muted" style={{ margin: 0 }}>{t.newHint}</p>
        <label className="small">{t.name}<input className="ainput" name="name" required maxLength={80} /></label>
        <label className="small">{t.price} (€)<input className="ainput" name="price" inputMode="decimal" placeholder="0,00" required /></label>
        <label className="small">{t.units}<input className="ainput" name="units" type="number" min="0" max="9999" /></label>
        <label className="small">{t.paid}<input className="ainput" name="paid" inputMode="decimal" placeholder="0,00" /></label>
        <button className="sbtn dark">{t.add}</button>
      </form>
    </AdminShell>
  );
}
