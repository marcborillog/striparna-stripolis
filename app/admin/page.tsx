import Link from "next/link";
import { sql } from "@/lib/db";
import { euro, nowInLjubljana } from "@/lib/format";
import { unitCost } from "@/lib/money";
import { CATEGORIES, INCOME, PERIODS, SOURCES, catLabel, cashNow, moneyIn, otherIn, range, sourceOf, stripeFee, summarise, vatPct, type Period } from "@/lib/finance";
import { saveAccounts, saveBalance } from "./actions";
import { AdminShell, adminLang, adminUser } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

const T = {
  sl: {
    hi: (n: string) => (n ? `Živjo, ${n}.` : "Živjo."),
    have: "Imamo zdaj", cashL: "V blagajni", bankL: "Na računu", notCounted: "še ni vpisano", counted: "vpisano", cashHint: (d: string) => `prešteto ${d} + prodaja od takrat`, update: "Posodobi",
    settings: "Nastavitve cen", disc: "Rabat %", vat: "DDV %", save: "Shrani", settingsHint: "Rabat dobavitelja se uporabi za oceno nabavne cene, dokler pri naslovu ni vpisana prava.",
    periods: { month: "Ta mesec", last: "Prejšnji mesec", year: "Letos", all: "Vse" } as Record<Period, string>,
    in: "Prišlo", out: "Šlo ven", result: "Ostane", margin: "Marža na prodanem",
    inHint: "prodaja + drugi prihodki", outHint: "stroški + ocena provizij kartic", resultHint: "prišlo − šlo ven", marginHint: "zaslužek na izvod po nabavni ceni, brez DDV",
    sell: "Prodaja v štacuni", spend: "Vpiši strošek", restock: "Naroči stripe",
    from: "Od kod pride denar", where: "Za kaj gre denar", noOut: "Še noben strošek. Vpiši ga z gumbom zgoraj.", noIn: "V tem obdobju še ni prodaje.",
    cardFees: "Provizije kartic (ocena)", months: "Zadnjih 6 mesecev", inL: "prišlo", outL: "šlo ven",
    top: "Najbolje prodajano", copies: "izv.", stock: "Zaloga", atCost: "po nabavni ceni", atPrice: "po prodajni ceni", ifSold: "zaslužek, če prodamo vse",
    collect: "Rezervacije, ki še niso plačane", todo: "Za urediti", orders: "spletnih naročil", low: "naslovov skoraj pošlo",
    note: "Nabavne cene so ocene (cena brez DDV − rabat dobavitelja), dokler pri naslovu ni vpisana prava. Rabate urediš spodaj v »Nastavitve cen«.",
  },
  en: {
    hi: (n: string) => (n ? `Hi, ${n}.` : "Hi."),
    have: "We have now", cashL: "In the till", bankL: "In the bank", notCounted: "not entered yet", counted: "entered", cashHint: (d: string) => `counted ${d} + sales since`, update: "Update",
    settings: "Price settings", disc: "Discount %", vat: "VAT %", save: "Save", settingsHint: "The supplier discount is used to estimate cost until a title has its real cost.",
    periods: { month: "This month", last: "Last month", year: "This year", all: "All time" } as Record<Period, string>,
    in: "Money in", out: "Money out", result: "Left over", margin: "Margin on sales",
    inHint: "sales + other income", outHint: "expenses + estimated card fees", resultHint: "in − out", marginHint: "profit per copy at cost price, excl. VAT",
    sell: "Sell in the shop", spend: "Add an expense", restock: "Order comics",
    from: "Where the money comes from", where: "What the money goes on", noOut: "No expenses yet. Add one with the button above.", noIn: "No sales in this period yet.",
    cardFees: "Card fees (estimate)", months: "Last 6 months", inL: "in", outL: "out",
    top: "Best sellers", copies: "sold", stock: "Stock", atCost: "at cost", atPrice: "at selling price", ifSold: "profit if it all sells",
    collect: "Reservations not paid yet", todo: "To do", orders: "web orders", low: "titles running out",
    note: "Costs are estimates (price excl. VAT − supplier discount) until a title has its real cost. Edit discounts below in “Price settings”.",
  },
};

const ym = (iso: string) => iso.slice(0, 7);

export default async function Money({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const lang = await adminLang();
  const t = T[lang];
  const { p: raw } = await searchParams;
  const period: Period = PERIODS.includes(raw as Period) ? (raw as Period) : "month";
  const today = nowInLjubljana().date;
  const [from, to] = range(period, today);
  const [y, m] = today.split("-").map(Number);
  const sixAgo = `${m > 5 ? y : y - 1}-${String(((m + 6) % 12) + 1).padStart(2, "0")}-01`;

  const vat = await vatPct();
  const [sales, expenses, recent, recentExp, stock, [pending], [todo]] = await Promise.all([
    moneyIn(from, to),
    sql<{ category: string; amount_cents: number }[]>`
      select category, amount_cents from expenses where (${from}::date is null or day >= ${from}::date) and (${to}::date is null or day < ${to}::date)`,
    moneyIn(sixAgo, null),
    sql<{ day: string; amount_cents: number }[]>`select to_char(day,'YYYY-MM-DD') as day, amount_cents from expenses where day >= ${sixAgo}::date`,
    sql<{ stock: number; price_cents: number; cost_cents: number | null; discount_pct: number | null }[]>`
      select p.stock, p.price_cents, p.cost_cents, s.discount_pct from products p left join suppliers s on s.id = p.supplier_id where p.stock > 0 and p.kind <> 'merch'`,
    sql<{ n: number; v: number }[]>`select count(*)::int as n, coalesce(sum(total_cents),0)::int as v from orders where channel <> 'shop' and payment <> 'stripe' and status in ('new','ready')`,
    sql<{ orders: number; low: number }[]>`select (select count(*) from orders where status in ('new','paid'))::int as orders,
      (select count(*) from products where stock < min_stock and on_order = 0 and online)::int as low`,
  ]);
  const [extra, extraRecent, bal, suppliers, cashNowV] = await Promise.all([
    otherIn(from, to),
    otherIn(sixAgo, null),
    sql<{ kind: string; amount_cents: number; at: string }[]>`select distinct on (kind) kind, amount_cents, to_char(day, 'DD. MM.') as at from balances order by kind, created_at desc`,
    sql<{ id: number; name: string; discount_pct: number }[]>`select id, name, discount_pct from suppliers order by name`,
    cashNow(),
  ]);
  const extraSum = extra.reduce((a, x) => a + x.amount_cents, 0);

  const s = summarise(sales, vat);
  const cardOrders = new Map<number, number>();
  for (const r of sales) if (sourceOf(r) === "web_card") cardOrders.set(r.order_id, r.total_cents);
  const fees = [...cardOrders.values()].reduce((a, v) => a + stripeFee(v), 0);
  const spent = expenses.reduce((a, e) => a + e.amount_cents, 0) + fees;
  const result = s.rev + extraSum - spent;

  const bySource = [
    ...SOURCES.map(src => ({ key: src.key, label: src[lang], v: sales.filter(r => sourceOf(r) === src.key).reduce((a, r) => a + r.qty * r.price_cents, 0) })),
    ...INCOME.map(src => ({ key: `in_${src.key}`, label: src[lang], v: extra.filter(x => x.source === src.key).reduce((a, x) => a + x.amount_cents, 0) })),
  ].filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  const byCat = [...CATEGORIES.map(c => ({ key: c.key, label: c[lang], v: expenses.filter(e => e.category === c.key).reduce((a, e) => a + e.amount_cents, 0) })),
    { key: "cardfees", label: t.cardFees, v: fees }].filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  for (const e of expenses) if (!CATEGORIES.some(c => c.key === e.category)) byCat.push({ key: e.category, label: catLabel(e.category, lang), v: e.amount_cents });

  const tops = [...sales.reduce((mp, r) => mp.set(r.title, (mp.get(r.title) ?? 0) + r.qty), new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 6 + i, 1)); return d.toISOString().slice(0, 7);
  }).map(k => {
    const rows = recent.filter(r => ym(r.day) === k);
    const cards = new Map<number, number>(); for (const r of rows) if (sourceOf(r) === "web_card") cards.set(r.order_id, r.total_cents);
    return { k, in: rows.reduce((a, r) => a + r.qty * r.price_cents, 0) + extraRecent.filter(x => ym(x.day) === k).reduce((a, x) => a + x.amount_cents, 0), out: recentExp.filter(e => ym(e.day) === k).reduce((a, e) => a + e.amount_cents, 0) + [...cards.values()].reduce((a, v) => a + stripeFee(v), 0) };
  });
  const peak = Math.max(1, ...months.flatMap(x => [x.in, x.out]));

  let atCost = 0, atPrice = 0, netStock = 0;
  for (const p of stock) { atCost += p.stock * unitCost(p.price_cents, p.cost_cents, p.discount_pct, vat); atPrice += p.stock * p.price_cents; netStock += p.stock * p.price_cents / (1 + vat / 100); }

  const e = (c: number) => euro(Math.round(c), lang);
  const pct = (x: number) => `${Math.round(x * 100)} %`;
  const share = (v: number, total: number) => (total ? Math.round((v / total) * 100) : 0);
  const totalIn = bySource.reduce((a, x) => a + x.v, 0), totalOut = byCat.reduce((a, x) => a + x.v, 0);
  const monthName = (k: string) => new Intl.DateTimeFormat(lang === "sl" ? "sl-SI" : "en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${k}-01T00:00:00Z`));

  return (
    <AdminShell active="">
      <div className="money-head">
        <h1>{t.hi((await adminUser()) || "")}</h1>
        <nav className="seg" aria-label="Period">
          {PERIODS.map(p => <Link key={p} href={p === "month" ? "/admin" : `/admin?p=${p}`} aria-current={p === period ? "true" : undefined}>{t.periods[p]}</Link>)}
        </nav>
      </div>

      <div className="box balances">
        <b style={{ flexBasis: "100%", fontSize: 15 }}>{t.have}</b>
        {(["cash", "bank"] as const).map(k => {
          const b0 = bal.find(x => x.kind === k);
          // Cash: what should be there now (last count ± what moved since). Bank: last balance entered.
          const b = k === "cash" && b0 && cashNowV.expected !== null ? { ...b0, amount_cents: cashNowV.expected } : b0;
          return (
            <form action={saveBalance} key={k}>
              <input type="hidden" name="kind" value={k} /><input type="hidden" name="back" value="/admin" />
              <span className="grow">{k === "cash" ? t.cashL : t.bankL}: <b>{b ? e(b.amount_cents) : "—"}</b> <span className="muted small">{b ? (k === "cash" ? t.cashHint(b.at) : `${t.counted} ${b.at}`) : t.notCounted}</span></span>
              <input className="ainput" name="amount" inputMode="decimal" placeholder="0,00" aria-label={`${k === "cash" ? t.cashL : t.bankL} €`} required />
              <button className="sbtn">{t.update}</button>
            </form>
          );
        })}
      </div>

      <div className="actions3">
        <Link className="act" href="/admin/till"><b>＋</b>{t.sell}</Link>
        <Link className="act" href="/admin/expenses"><b>−</b>{t.spend}</Link>
        <Link className="act" href="/admin/supply"><b>↻</b>{t.restock}</Link>
      </div>

      <div className="kpis big">
        <div className="kpi"><b className="pos">{e(s.rev + extraSum)}</b><span>{t.in}</span><small>{t.inHint}</small></div>
        <div className="kpi"><b>{e(spent)}</b><span>{t.out}</span><small>{t.outHint}</small></div>
        <div className="kpi"><b className={result < 0 ? "hot" : "pos"}>{e(result)}</b><span>{t.result}</span><small>{t.resultHint}</small></div>
        <div className="kpi"><b>{s.netRev ? pct(s.margin) : "—"}</b><span>{t.margin}</span><small>{t.marginHint}</small></div>
      </div>

      <div className="cols2">
        <div className="box">
          <h2>{t.from}</h2>
          {bySource.length ? bySource.map(x => (
            <div className="bar-row" key={x.key}>
              <div className="bar-lbl"><span>{x.label}</span><b>{e(x.v)}</b><span className="muted">{share(x.v, totalIn)} %</span></div>
              <div className="bar"><i style={{ width: `${share(x.v, totalIn)}%` }} /></div>
            </div>
          )) : <p className="muted">{t.noIn}</p>}
          {pending.n > 0 && <p className="muted small" style={{ marginTop: 12 }}>{t.collect}: <b>{e(pending.v)}</b> ({pending.n})</p>}
        </div>
        <div className="box">
          <h2>{t.where}</h2>
          {byCat.length ? byCat.map(x => (
            <div className="bar-row" key={x.key}>
              <div className="bar-lbl"><span>{x.label}</span><b>{e(x.v)}</b><span className="muted">{share(x.v, totalOut)} %</span></div>
              <div className="bar out"><i style={{ width: `${share(x.v, totalOut)}%` }} /></div>
            </div>
          )) : <p className="muted">{t.noOut}</p>}
        </div>
      </div>

      <div className="box">
        <h2>{t.months}</h2>
        <div className="chart" role="img" aria-label={months.map(x => `${monthName(x.k)}: ${t.inL} ${e(x.in)}, ${t.outL} ${e(x.out)}`).join("; ")}>
          {months.map(x => (
            <div className="col" key={x.k}>
              <div className="pair">
                <i className="in" style={{ height: `${(x.in / peak) * 100}%` }} title={`${t.inL} ${e(x.in)}`} />
                <i className="out" style={{ height: `${(x.out / peak) * 100}%` }} title={`${t.outL} ${e(x.out)}`} />
              </div>
              <span>{monthName(x.k)}</span>
            </div>
          ))}
        </div>
        <p className="legend"><span className="sw in" />{t.inL} <span className="sw out" />{t.outL}</p>
      </div>

      <div className="cols2">
        <div className="box">
          <h2>{t.top}</h2>
          {tops.length ? tops.map(([title, q]) => (
            <div className="li" key={title}><span className="grow">{title}</span><span className="muted small">{q} {t.copies}</span></div>
          )) : <p className="muted">{t.noIn}</p>}
        </div>
        <div className="box">
          <h2><Link href="/admin/inventory" style={{ textDecoration: "none" }}>{t.stock} →</Link></h2>
          <div className="li"><span className="grow">{t.atCost}</span><b>{e(atCost)}</b></div>
          <div className="li"><span className="grow">{t.atPrice}</span><b>{e(atPrice)}</b></div>
          <div className="li"><span className="grow">{t.ifSold}</span><b>{e(netStock - atCost)}</b></div>
          {(todo.orders > 0 || todo.low > 0) && (
            <p className="small" style={{ marginTop: 12 }}>
              {t.todo}: {todo.orders > 0 && <Link href="/admin/orders">{todo.orders} {t.orders}</Link>}
              {todo.orders > 0 && todo.low > 0 && " · "}
              {todo.low > 0 && <Link href="/admin/supply">{todo.low} {t.low}</Link>}
            </p>
          )}
        </div>
      </div>
      <details className="box settings" id="settings">
        <summary>{t.settings}</summary>
        <p className="muted small">{t.settingsHint}</p>
        <form action={saveAccounts}>
          {suppliers.map(sp => (
            <div className="li" key={sp.id}><span className="grow">{sp.name}</span>
              <label className="small" style={{ display: "flex", gap: 6, alignItems: "center" }}>{t.disc}
                <input className="ainput" name={`d_${sp.id}`} type="number" min="0" max="90" defaultValue={sp.discount_pct ?? 30} style={{ width: 76, minHeight: 34, padding: "2px 8px" }} /></label>
            </div>
          ))}
          <div className="li"><span className="grow">{t.vat}</span>
            <input className="ainput" name="vat" inputMode="decimal" defaultValue={vat} aria-label={t.vat} style={{ width: 76, minHeight: 34, padding: "2px 8px" }} /></div>
          <button className="sbtn dark" style={{ marginTop: 10 }}>{t.save}</button>
        </form>
      </details>
      <p className="muted small">{t.note}</p>
    </AdminShell>
  );
}
