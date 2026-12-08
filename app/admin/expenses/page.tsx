import { sql } from "@/lib/db";
import { euro, nowInLjubljana } from "@/lib/format";
import { CATEGORIES, catLabel } from "@/lib/finance";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { addExpense, deleteExpense } from "../actions";

export const dynamic = "force-dynamic";

const T = {
  sl: {
    title: "Stroški", lead: "Vse, kar plačamo: stripi, najemnina, pošta, oglasi… Vpiši znesek z DDV.",
    amount: "Znesek (€)", what: "Za kaj", note: "Opomba (neobvezno)", notePh: "npr. račun Gardners 1234", day: "Datum", paid: "Plačano", supplier: "Dobavitelj (neobvezno)",
    cash: "Gotovina", card: "Kartica", bank: "Nakazilo", add: "Dodaj strošek", list: "Zadnji stroški", none: "Še ni stroškov.", del: "Izbriši", total: "Ta mesec skupaj",
  },
  en: {
    title: "Expenses", lead: "Everything we pay for: comics, rent, postage, ads… Enter the amount including VAT.",
    amount: "Amount (€)", what: "What for", note: "Note (optional)", notePh: "e.g. Gardners invoice 1234", day: "Date", paid: "Paid by", supplier: "Supplier (optional)",
    cash: "Cash", card: "Card", bank: "Bank transfer", add: "Add expense", list: "Latest expenses", none: "No expenses yet.", del: "Delete", total: "This month in total",
  },
};

export default async function Expenses() {
  const lang = await adminLang();
  const t = T[lang];
  const today = nowInLjubljana().date;
  const [rows, suppliers, [month]] = await Promise.all([
    sql<{ id: number; day: string; category: string; note: string; amount_cents: number; paid_by: string; who: string; supplier: string | null }[]>`
      select e.id, to_char(e.day,'YYYY-MM-DD') as day, e.category, e.note, e.amount_cents, e.paid_by, e.who, s.name as supplier
      from expenses e left join suppliers s on s.id = e.supplier_id order by e.day desc, e.id desc limit 100`,
    sql<{ id: number; name: string }[]>`select id, name from suppliers order by name`,
    sql<{ v: number }[]>`select coalesce(sum(amount_cents),0)::int as v from expenses where date_trunc('month', day) = date_trunc('month', ${today}::date)`,
  ]);
  const paidLabel = (p: string) => (p === "cash" ? t.cash : p === "bank" ? t.bank : t.card);
  return (
    <AdminShell active="expenses">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      <form action={addExpense} className="box exp-form">
        <label className="amount">{t.amount}<input className="ainput" name="amount" inputMode="decimal" required placeholder="0,00" autoFocus /></label>
        <fieldset className="cats">
          <legend>{t.what}</legend>
          {CATEGORIES.map((c, i) => (
            <label key={c.key} className="chip"><input type="radio" name="category" value={c.key} defaultChecked={i === 0} />{c[lang]}</label>
          ))}
        </fieldset>
        <label>{t.note}<input className="ainput" name="note" placeholder={t.notePh} maxLength={300} /></label>
        <div className="row3">
          <label>{t.day}<input className="ainput" type="date" name="day" defaultValue={today} /></label>
          <label>{t.paid}
            <select className="ainput" name="paid_by" defaultValue="card"><option value="card">{t.card}</option><option value="cash">{t.cash}</option><option value="bank">{t.bank}</option></select>
          </label>
          <label>{t.supplier}
            <select className="ainput" name="supplier_id" defaultValue=""><option value="">—</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </label>
        </div>
        <button className="btn">{t.add}</button>
      </form>

      <h2>{t.list} <span className="muted small" style={{ fontWeight: 400 }}>· {t.total}: {euro(month.v, lang)}</span></h2>
      <div className="box">
        {rows.length ? rows.map(r => (
          <div className="li" key={r.id}>
            <span className="muted small" style={{ minWidth: 52 }}>{Number(r.day.slice(8))}. {Number(r.day.slice(5, 7))}.</span>
            <span className="tag">{catLabel(r.category, lang)}</span>
            <span className="grow">{r.note || r.supplier || ""} <span className="muted small">· {paidLabel(r.paid_by)}{r.who ? ` · ${r.who}` : ""}</span></span>
            <b style={{ fontVariantNumeric: "tabular-nums" }}>{euro(r.amount_cents, lang)}</b>
            <form action={deleteExpense}><input type="hidden" name="id" value={r.id} /><button className="sbtn" aria-label={`${t.del} ${euro(r.amount_cents, lang)}`}>×</button></form>
          </div>
        )) : <p className="muted">{t.none}</p>}
      </div>
    </AdminShell>
  );
}
