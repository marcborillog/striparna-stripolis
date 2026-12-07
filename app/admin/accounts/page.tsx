import { sql } from "@/lib/db";
import { euro } from "@/lib/format";
import { DEFAULT_VAT, net, unitCost } from "@/lib/money";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { saveAccounts } from "../actions";

export const dynamic = "force-dynamic";

const T = {
  sl: {
    title: "Finance", lead: "Ocene iz zaloge in prodaje. Cene vključujejo DDV. Nabavna cena je cena brez DDV minus rabat dobavitelja, razen če ima naslov vpisano svojo nabavno ceno (Zaloga → Uredi).",
    retail: "zaloga po prodajni ceni", cost: "zaloga po nabavni ceni", profit: "zaslužek, če prodamo vse", onOrder: "naročeno, na poti (nabavno)",
    sales: "Prodaja", month: "Ta mesec", all: "Skupaj", shop: "Štacuna", web: "Splet", total: "Skupaj", units: "izvodov", revenue: "Promet", estProfit: "Ocenjeni zaslužek",
    bySup: "Po dobavitelju", sup: "Dobavitelj", titles: "Naslovov na polici", copies: "Izvodov", disc: "Rabat %", vat: "DDV %", save: "Shrani", none: "Brez dobavitelja",
    note: "Rabate popravi, ko bodo pogoji z dobavitelji znani (npr. Gardners).",
  },
  en: {
    title: "Accounts", lead: "Estimates from stock and sales. Prices include VAT. Cost is the price without VAT minus the supplier's discount, unless a title has its own cost set (Inventory → Edit).",
    retail: "stock at selling price", cost: "stock at cost", profit: "profit if everything sells", onOrder: "on order, on the way (at cost)",
    sales: "Sales", month: "This month", all: "All time", shop: "Shop", web: "Web", total: "Total", units: "copies", revenue: "Revenue", estProfit: "Est. profit",
    bySup: "By supplier", sup: "Supplier", titles: "Titles on shelf", copies: "Copies", disc: "Discount %", vat: "VAT %", save: "Save", none: "No supplier",
    note: "Update the discounts once the supplier terms are known (e.g. Gardners).",
  },
};

type P = { id: number; stock: number; on_order: number; price_cents: number; cost_cents: number | null; supplier_id: number | null; discount_pct: number | null };
type S = { channel: string; this_month: boolean; qty: number; price_cents: number; product_id: number | null };

export default async function Accounts() {
  const lang = await adminLang();
  const t = T[lang];
  const [products, suppliers, sales, [vatRow]] = await Promise.all([
    sql<P[]>`select p.id, p.stock, p.on_order, p.price_cents, p.cost_cents, p.supplier_id, s.discount_pct from products p left join suppliers s on s.id = p.supplier_id`,
    sql<{ id: number; name: string; discount_pct: number }[]>`select id, name, discount_pct from suppliers order by name`,
    sql<S[]>`select o.channel, date_trunc('month', o.created_at at time zone 'Europe/Ljubljana') = date_trunc('month', now() at time zone 'Europe/Ljubljana') as this_month,
                    oi.qty, oi.price_cents, oi.product_id
             from order_items oi join orders o on o.id = oi.order_id
             where o.status in ('new','paid','ready','done')`,
    sql<{ value: number }[]>`select value from settings where key = 'vat_pct'`,
  ]);
  const vat = Number(vatRow?.value ?? DEFAULT_VAT);
  const byId = new Map(products.map(p => [p.id, p]));
  const costOf = (p: P) => unitCost(p.price_cents, p.cost_cents, p.discount_pct, vat);

  let retail = 0, cost = 0, netv = 0, onOrder = 0;
  for (const p of products) {
    retail += p.stock * p.price_cents;
    cost += p.stock * costOf(p);
    netv += p.stock * net(p.price_cents, vat);
    onOrder += p.on_order * costOf(p);
  }
  const sum = (rows: S[]) => rows.reduce((acc, r) => {
    const p = r.product_id ? byId.get(r.product_id) : undefined;
    const c = p ? unitCost(r.price_cents, p.cost_cents, p.discount_pct, vat) : unitCost(r.price_cents, null, null, vat);
    acc.units += r.qty; acc.rev += r.qty * r.price_cents; acc.profit += r.qty * (net(r.price_cents, vat) - c);
    return acc;
  }, { units: 0, rev: 0, profit: 0 });
  const periods = [
    { label: t.month, rows: sales.filter(s => s.this_month) },
    { label: t.all, rows: sales },
  ];
  const bySup = [...suppliers.map(s => ({ id: s.id, name: s.name, d: s.discount_pct })), { id: 0, name: t.none, d: null as number | null }].map(s => {
    const ps = products.filter(p => (p.supplier_id ?? 0) === s.id && p.stock > 0);
    return { ...s, titles: ps.length, copies: ps.reduce((n, p) => n + p.stock, 0), retail: ps.reduce((n, p) => n + p.stock * p.price_cents, 0), cost: ps.reduce((n, p) => n + p.stock * costOf(p), 0) };
  }).filter(s => s.id !== 0 || s.titles > 0);
  const e = (c: number) => euro(Math.round(c), lang);

  return (
    <AdminShell active="accounts">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      <div className="kpis">
        <div className="kpi"><b>{e(retail)}</b><span>{t.retail}</span></div>
        <div className="kpi"><b>{e(cost)}</b><span>{t.cost}</span></div>
        <div className="kpi"><b>{e(netv - cost)}</b><span>{t.profit}</span></div>
        <div className="kpi"><b>{e(onOrder)}</b><span>{t.onOrder}</span></div>
      </div>

      <h2>{t.sales}</h2>
      <div className="box" style={{ overflowX: "auto" }}>
        <table className="atable">
          <thead><tr><th></th><th>{t.shop}</th><th>{t.web}</th><th>{t.total}</th><th>{t.estProfit}</th></tr></thead>
          <tbody>
            {periods.map(p => {
              const shop = sum(p.rows.filter(r => r.channel === "shop"));
              const web = sum(p.rows.filter(r => r.channel !== "shop"));
              const all = sum(p.rows);
              return (
                <tr key={p.label}>
                  <th scope="row">{p.label}</th>
                  <td>{e(shop.rev)} <span className="muted small">· {shop.units} {t.units}</span></td>
                  <td>{e(web.rev)} <span className="muted small">· {web.units} {t.units}</span></td>
                  <td><b>{e(all.rev)}</b></td>
                  <td>{e(all.profit)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 style={{ marginTop: 28 }}>{t.bySup}</h2>
      <form action={saveAccounts} className="box" style={{ overflowX: "auto" }}>
        <table className="atable">
          <thead><tr><th>{t.sup}</th><th>{t.titles}</th><th>{t.copies}</th><th>{t.retail}</th><th>{t.cost}</th><th>{t.disc}</th></tr></thead>
          <tbody>
            {bySup.map(s => (
              <tr key={s.id}>
                <th scope="row">{s.name}</th><td>{s.titles}</td><td>{s.copies}</td><td>{e(s.retail)}</td><td>{e(s.cost)}</td>
                <td>{s.id ? <input className="ainput" name={`d_${s.id}`} type="number" min="0" max="90" defaultValue={s.d ?? 30} aria-label={`${t.disc} ${s.name}`} style={{ width: 76, minHeight: 34, padding: "2px 8px" }} /> : "30"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 14 }}>
          <label className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}>{t.vat}<input className="ainput" name="vat" inputMode="decimal" defaultValue={vat} style={{ width: 70, minHeight: 34, padding: "2px 8px" }} /></label>
          <button className="sbtn dark">{t.save}</button>
          <span className="muted small">{t.note}</span>
        </div>
      </form>
    </AdminShell>
  );
}
