import { sql } from "@/lib/db";
import { euro } from "@/lib/format";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { addDrink, buyDrink, editDrink, deleteDrink, undoDrinkUsed, addBottles, finishBottle, unfinishBottle, removeBottle, setPoured } from "../actions";

export const dynamic = "force-dynamic";

/* Drinks (Marc, 22 Dec 2026): stock like the comics. What we paid gives a cost per unit; only the ones sold count as
   a cost in the month ("what the material cost us" on Finances). What's left on the shelf waits for the next event.
   A drink taken off the list after it was sold keeps its row for those sales (min_stock = -1 hides it). */
type D = { id: number; title: string; price_cents: number; stock: number; cost_cents: number | null; sold: number; poured: boolean };
/* Bottles (Marc, 22 Dec 2026): glasses and cocktails are "poured" — no stock count, no cost per glass. Their cost is the
   bottles: a bottle's whole price counts as material the day someone presses "Bottle finished". */
type B = { name: string; open: number; cost: number; done_month: number };
type F = { id: number; name: string; cost_cents: number; at: string };
type U = { id: number; title: string; qty: number; cost_cents: number; at: string };

const T = {
  sl: {
    title: "Stroški", lead: "Pijača je zaloga kot stripi. Ko jo kupiš, vpiši koliko enot in koliko je stalo vse skupaj: sistem izračuna ceno na enoto. Prodaš jo v Prodaji. Kot strošek meseca šteje samo prodana pijača; kar ostane, počaka na naslednji dogodek.",
    name: "Pijača", price: "Prodajna cena", stock: "Na zalogi", cost: "Stane nas", margin: "Zaslužek na enoto", sold: "Prodano",
    buy: "Kupili smo", units: "Enot", paid: "Plačano skupaj (€)", add: "Dodaj", newT: "Nova pijača", newHint: "Npr. Pivo 0,5 l · 3 €. Prvi nakup lahko vpišeš takoj ali pozneje.",
    edit: "Popravi", save: "Shrani", del: "Odstrani", delQ: "Odstranim to pijačo iz seznama?", none: "Še ni nobene pijače. Dodaj prvo spodaj.",
    err: "Manjka ime, cena ali število enot in znesek.", ok: "Zaloga posodobljena.", unknown: "ni znano", count: "Popravi zalogo (štetje)", countHint: "Če jih je manj (smo jih popili, ena se je razbila), se razlika šteje kot strošek materiala ta mesec.", used: "Brez prodaje ta mesec (popili smo, razbito …)",
    poured: "Iz steklenic", pouredHint: "Kozarec ali koktajl: brez zaloge, strošek so steklenice.", pouredBox: "Točimo iz steklenic (kozarec, koktajl)",
    toPoured: "Točimo iz steklenic", toUnits: "Prodajamo po enotah",
    bTitle: "Steklenice", bLead: "Coca-Cola, tonik, alkohol … iz katerih točimo kozarce in koktajle. Ko je steklenica prazna, pritisni »Steklenica je prazna«: takrat se njena cena šteje kot strošek materiala ta mesec. Polne in odprte čakajo na naslednji dogodek.",
    bName: "Steklenica", bNamePh: "Npr. Coca-Cola 1,5 l", bCount: "Koliko", bPaid: "Plačano skupaj (€)", bAdd: "Dodaj steklenice",
    bOpen: "na zalogi", bEach: "povprečno", bFinish: "Steklenica je prazna", bFinishQ: "Je ena steklenica tega prazna?", bRemove: "Odstrani eno (vneseno po pomoti)",
    bMonth: "Prazne ta mesec", bNone: "Še ni steklenic.", bUndo: "Razveljavi", bErr: "Manjka ime ali znesek.", bOk: "Steklenice dodane.",
  },
  en: {
    title: "Expenses", lead: "Drinks are stock, like the comics. When you buy some, enter how many units and what they cost in total: the system works out the cost per unit. Sell them on the Sell page. Only the drinks sold count as a cost in the month; what's left waits for the next event.",
    name: "Drink", price: "Sale price", stock: "In stock", cost: "Costs us", margin: "Profit per unit", sold: "Sold",
    buy: "We bought", units: "Units", paid: "Paid in total (€)", add: "Add", newT: "New drink", newHint: "E.g. Beer 0.5 l · €3. Enter the first purchase now or later.",
    edit: "Edit", save: "Save", del: "Remove", delQ: "Remove this drink from the list?", none: "No drinks yet. Add the first one below.",
    err: "A name, a price, or the units and amount are missing.", ok: "Stock updated.", unknown: "unknown", count: "Correct the stock (count)", countHint: "If there are fewer (we drank them, one broke), the difference counts as material this month.", used: "Without a sale this month (we drank them, broken…)",
    poured: "From the bottles", pouredHint: "A glass or a cocktail: no stock count, the bottles are the cost.", pouredBox: "Poured from bottles (a glass, a cocktail)",
    toPoured: "Poured from bottles", toUnits: "Sold by the unit",
    bTitle: "Bottles", bLead: "Coca-Cola, tonic, alcohol… that we pour glasses and cocktails from. When a bottle is empty, press \"Bottle finished\": then its price counts as material this month. Full and open ones wait for the next event.",
    bName: "Bottle", bNamePh: "E.g. Coca-Cola 1.5 l", bCount: "How many", bPaid: "Paid in total (€)", bAdd: "Add bottles",
    bOpen: "in stock", bEach: "on average", bFinish: "Bottle finished", bFinishQ: "Is one bottle of this empty?", bRemove: "Remove one (entered by mistake)",
    bMonth: "Finished this month", bNone: "No bottles yet.", bUndo: "Undo", bErr: "A name or the amount is missing.", bOk: "Bottles added.",
  },
};

export default async function Drinks({ searchParams }: { searchParams: Promise<{ err?: string; ok?: string }> }) {
  const lang = await adminLang();
  const t = T[lang];
  const sp = await searchParams;
  const drinks = await sql<D[]>`select p.id, p.title, p.price_cents, p.stock, p.cost_cents, p.poured,
      coalesce((select sum(oi.qty) from order_items oi join orders o on o.id = oi.order_id where oi.product_id = p.id and o.status = 'done'), 0)::int as sold
    from products p where p.kind = 'drink' and p.min_stock >= 0 order by p.title`;
  const bottles = await sql<B[]>`select name, count(*) filter (where finished_at is null)::int as open,
      round(avg(cost_cents))::int as cost,
      count(*) filter (where finished_at >= date_trunc('month', now() at time zone 'Europe/Ljubljana') at time zone 'Europe/Ljubljana')::int as done_month
    from bottles group by name order by name`;
  const finished = await sql<F[]>`select id, name, cost_cents, to_char(finished_at at time zone 'Europe/Ljubljana', 'DD. MM. HH24:MI') as at from bottles
    where finished_at >= date_trunc('month', now() at time zone 'Europe/Ljubljana') at time zone 'Europe/Ljubljana' order by finished_at desc`;
  const used = await sql<U[]>`select u.id, p.title, u.qty, u.cost_cents, to_char(u.at at time zone 'Europe/Ljubljana', 'DD. MM. HH24:MI') as at
    from drink_used u join products p on p.id = u.product_id
    where u.at >= date_trunc('month', now() at time zone 'Europe/Ljubljana') at time zone 'Europe/Ljubljana' order by u.at desc`;
  const e = (c: number) => euro(c, lang);
  return (
    <AdminShell active="drinks">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      {sp.err && <p className="box warns" role="alert">{sp.err === "bottle" ? t.bErr : t.err}</p>}
      {sp.ok && <p className="box" role="status" style={{ fontWeight: 600 }}>✓ {sp.ok === "b" ? t.bOk : t.ok}</p>}

      <div className="drinks">
        {drinks.length === 0 && <p className="muted">{t.none}</p>}
        {drinks.map(d => (
          <div className="box drink" key={d.id}>
            <div className="drink-top">
              <b className="drink-name">{d.title}</b>
              <span>{t.price} <b>{e(d.price_cents)}</b></span>
              {d.poured ? <span className="muted">{t.poured}: {t.pouredHint}</span> : <>
                <span>{t.stock} <b className={d.stock <= 0 ? "out" : ""}>{d.stock}</b></span>
                <span>{t.cost} <b>{d.cost_cents !== null ? e(d.cost_cents) : t.unknown}</b></span>
                {d.cost_cents !== null && <span>{t.margin} <b>{e(d.price_cents - d.cost_cents)}</b></span>}
              </>}
              <span className="muted">{t.sold} {d.sold}</span>
            </div>
            {!d.poured && <form action={buyDrink} className="drink-buy">
              <input type="hidden" name="id" value={d.id} />
              <b className="small">{t.buy}</b>
              <label className="small">{t.units}<input className="ainput" name="units" type="number" min="1" max="9999" required /></label>
              <label className="small">{t.paid}<input className="ainput" name="paid" inputMode="decimal" placeholder="0,00" required /></label>
              <button className="sbtn dark">{t.add}</button>
            </form>}
            <details className="drink-edit">
              <summary className="small">{t.edit}</summary>
              <form action={editDrink} className="drink-buy">
                <input type="hidden" name="id" value={d.id} />
                <label className="small">{t.price}<input className="ainput" name="price" inputMode="decimal" defaultValue={(d.price_cents / 100).toFixed(2).replace(".", ",")} /></label>
                {!d.poured && <label className="small">{t.count}<input className="ainput" name="stock" type="number" min="0" max="9999" placeholder={String(d.stock)} /></label>}
                {!d.poured && <span className="small muted" style={{ flexBasis: "100%" }}>{t.countHint}</span>}
                <button className="sbtn dark">{t.save}</button>
              </form>
              <form action={setPoured} style={{ marginTop: 8 }}>
                <input type="hidden" name="id" value={d.id} />
                <input type="hidden" name="poured" value={d.poured ? "0" : "1"} />
                <button className="sbtn">{d.poured ? t.toUnits : t.toPoured}</button>
              </form>
              <form action={deleteDrink} style={{ marginTop: 8 }}>
                <input type="hidden" name="id" value={d.id} />
                <button className="sbtn" data-confirm={t.delQ}>{t.del}</button>
              </form>
            </details>
          </div>
        ))}
      </div>

      {used.length > 0 && (
        <div className="box" style={{ marginTop: 10 }}>
          <b className="small">{t.used}</b>
          {used.map(x => (
            <form action={undoDrinkUsed} key={x.id} className="li small">
              <input type="hidden" name="id" value={x.id} />
              <span className="grow">{x.at} · {x.qty} × {x.title}</span><span>{e(x.cost_cents)}</span>
              <button className="sbtn">{t.bUndo}</button>
            </form>
          ))}
        </div>
      )}

      <h2 style={{ marginTop: 28 }}>{t.newT}</h2>
      <form action={addDrink} className="box drink-new">
        <p className="small muted" style={{ margin: 0 }}>{t.newHint}</p>
        <label className="small">{t.name}<input className="ainput" name="name" required maxLength={80} /></label>
        <label className="small">{t.price} (€)<input className="ainput" name="price" inputMode="decimal" placeholder="0,00" required /></label>
        <label className="small">{t.units}<input className="ainput" name="units" type="number" min="0" max="9999" /></label>
        <label className="small">{t.paid}<input className="ainput" name="paid" inputMode="decimal" placeholder="0,00" /></label>
        <label className="small" style={{ display: "flex", gap: 6, alignItems: "center", flexBasis: "100%" }}><input type="checkbox" name="poured" /> {t.pouredBox}</label>
        <button className="sbtn dark">{t.add}</button>
      </form>

      <h2 style={{ marginTop: 28 }} id="bottles">{t.bTitle}</h2>
      <p className="lead">{t.bLead}</p>
      <div className="drinks">
        {bottles.length === 0 && <p className="muted">{t.bNone}</p>}
        {bottles.map(b => (
          <div className="box drink" key={b.name}>
            <div className="drink-top">
              <b className="drink-name">{b.name}</b>
              <span>{t.bOpen} <b className={b.open <= 0 ? "out" : ""}>{b.open}</b></span>
              <span>{t.bEach} <b>{e(b.cost)}</b></span>
              {b.done_month > 0 && <span className="muted">{t.bMonth}: {b.done_month}</span>}
            </div>
            {b.open > 0 && <div className="drink-buy">
              <form action={finishBottle}><input type="hidden" name="name" value={b.name} /><button className="sbtn dark" data-confirm={t.bFinishQ}>{t.bFinish}</button></form>
              <form action={removeBottle}><input type="hidden" name="name" value={b.name} /><button className="sbtn">{t.bRemove}</button></form>
            </div>}
          </div>
        ))}
      </div>
      {finished.length > 0 && (
        <div className="box" style={{ marginTop: 10 }}>
          <b className="small">{t.bMonth}</b>
          {finished.map(x => (
            <form action={unfinishBottle} key={x.id} className="li small">
              <input type="hidden" name="id" value={x.id} />
              <span className="grow">{x.at} · {x.name}</span><span>{e(x.cost_cents)}</span>
              <button className="sbtn">{t.bUndo}</button>
            </form>
          ))}
        </div>
      )}
      <form action={addBottles} className="box drink-new" style={{ marginTop: 10 }}>
        <label className="small">{t.bName}<input className="ainput" name="name" required maxLength={60} placeholder={t.bNamePh} list="bottle-names" /></label>
        <datalist id="bottle-names">{bottles.map(b => <option key={b.name} value={b.name} />)}</datalist>
        <label className="small">{t.bCount}<input className="ainput" name="count" type="number" min="1" max="50" defaultValue={1} required /></label>
        <label className="small">{t.bPaid}<input className="ainput" name="paid" inputMode="decimal" placeholder="0,00" required /></label>
        <button className="sbtn dark">{t.bAdd}</button>
      </form>
    </AdminShell>
  );
}
