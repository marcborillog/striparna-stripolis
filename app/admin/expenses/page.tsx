import Link from "next/link";
import { sql } from "@/lib/db";
import { euro, nowInLjubljana } from "@/lib/format";
import { CATEGORIES, INCOME, PAID_BY, catLabel, incomeLabel, paidLabel } from "@/lib/finance";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { addExpense, addIncome, deleteExpense, deleteIncome } from "../actions";

export const dynamic = "force-dynamic";

const T = {
  sl: {
    title: "Stroški in drugi prihodki", lead: "Vse, kar plačamo (z DDV), in denar, ki ni prodaja: subvencije, sejmi, delavnice.",
    outTab: "Plačali smo", inTab: "Dobili smo (ni prodaja)",
    amount: "Znesek (€)", what: "Za kaj", from: "Od kod", note: "Opomba (neobvezno)", notePh: "npr. račun Gardners 1234", day: "Datum", paid: "Kdo je plačal", supplier: "Dobavitelj (neobvezno)",
    to: "Kam je prišlo", cash: "V blagajno", bank: "Na račun",
    addOut: "Dodaj strošek", addIn: "Dodaj prihodek", list: "Zadnji vnosi", none: "Še nič.", del: "Izbriši", out: "Ta mesec stroški", inn: "drugi prihodki",
    owe: (who: string, v: string) => `Štacuna dolguje ${who}: ${v}`,
  },
  en: {
    title: "Expenses & other income", lead: "Everything we pay for (incl. VAT), and money that isn't a sale: grants, fairs, workshops.",
    outTab: "We paid", inTab: "We received (not a sale)",
    amount: "Amount (€)", what: "What for", from: "From", note: "Note (optional)", notePh: "e.g. Gardners invoice 1234", day: "Date", paid: "Who paid", supplier: "Supplier (optional)",
    to: "Where it went", cash: "Into the till", bank: "Into the bank",
    addOut: "Add expense", addIn: "Add income", list: "Latest entries", none: "Nothing yet.", del: "Delete", out: "Expenses this month", inn: "other income",
    owe: (who: string, v: string) => `The shop owes ${who}: ${v}`,
  },
};

type Row = { kind: "out" | "in"; id: number; day: string; cat: string; note: string; amount_cents: number; how: string; who: string; supplier: string | null };

export default async function Expenses({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const lang = await adminLang();
  const t = T[lang];
  const tab = (await searchParams).t === "in" ? "in" : "out";
  const today = nowInLjubljana().date;
  const [rows, suppliers, [month], owed] = await Promise.all([
    sql<Row[]>`
      (select 'out' as kind, e.id, to_char(e.day,'YYYY-MM-DD') as day, e.category as cat, e.note, e.amount_cents, e.paid_by as how, e.who, s.name as supplier, e.created_at
         from expenses e left join suppliers s on s.id = e.supplier_id)
      union all
      (select 'in', i.id, to_char(i.day,'YYYY-MM-DD'), i.source, i.note, i.amount_cents, i.paid_to, i.who, null, i.created_at from income i)
      order by day desc, created_at desc limit 100`,
    sql<{ id: number; name: string }[]>`select id, name from suppliers order by name`,
    sql<{ out: number; inn: number }[]>`select
      (select coalesce(sum(amount_cents),0)::int from expenses where date_trunc('month', day) = date_trunc('month', ${today}::date)) as out,
      (select coalesce(sum(amount_cents),0)::int from income where date_trunc('month', day) = date_trunc('month', ${today}::date)) as inn`,
    sql<{ paid_by: string; v: number }[]>`select paid_by, sum(amount_cents)::int as v from expenses where paid_by in ('izar','marc') group by paid_by`,
  ]);
  return (
    <AdminShell active="expenses">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      <nav className="tabs">
        <Link href="/admin/expenses" aria-current={tab === "out" ? "page" : undefined}>− {t.outTab}</Link>
        <Link href="/admin/expenses?t=in" aria-current={tab === "in" ? "page" : undefined}>+ {t.inTab}</Link>
      </nav>

      {tab === "out" ? (
        <form action={addExpense} className="box exp-form">
          <label className="amount">{t.amount}<input className="ainput" name="amount" inputMode="decimal" required placeholder="0,00" autoFocus /></label>
          <fieldset className="cats">
            <legend>{t.what}</legend>
            {CATEGORIES.map((c, i) => (
              <label key={c.key} className="chip"><input type="radio" name="category" value={c.key} defaultChecked={i === 0} />{c[lang]}</label>
            ))}
          </fieldset>
          <fieldset className="cats">
            <legend>{t.paid}</legend>
            {PAID_BY.map((c, i) => (
              <label key={c.key} className="chip"><input type="radio" name="paid_by" value={c.key} defaultChecked={i === 1} />{c[lang]}</label>
            ))}
          </fieldset>
          <label>{t.note}<input className="ainput" name="note" placeholder={t.notePh} maxLength={300} /></label>
          <div className="row3">
            <label>{t.day}<input className="ainput" type="date" name="day" defaultValue={today} /></label>
            <label>{t.supplier}
              <select className="ainput" name="supplier_id" defaultValue=""><option value="">—</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            </label>
          </div>
          <button className="btn">{t.addOut}</button>
        </form>
      ) : (
        <form action={addIncome} className="box exp-form">
          <label className="amount">{t.amount}<input className="ainput" name="amount" inputMode="decimal" required placeholder="0,00" autoFocus /></label>
          <fieldset className="cats">
            <legend>{t.from}</legend>
            {INCOME.map((c, i) => (
              <label key={c.key} className="chip"><input type="radio" name="source" value={c.key} defaultChecked={i === 0} />{c[lang]}</label>
            ))}
          </fieldset>
          <fieldset className="cats">
            <legend>{t.to}</legend>
            <label className="chip"><input type="radio" name="paid_to" value="bank" defaultChecked />{t.bank}</label>
            <label className="chip"><input type="radio" name="paid_to" value="cash" />{t.cash}</label>
          </fieldset>
          <label>{t.note}<input className="ainput" name="note" maxLength={300} /></label>
          <label style={{ maxWidth: 240 }}>{t.day}<input className="ainput" type="date" name="day" defaultValue={today} /></label>
          <button className="btn">{t.addIn}</button>
        </form>
      )}

      {owed.map(o => <p key={o.paid_by} className="box small" role="note">{t.owe(lang === "sl" ? (o.paid_by === "izar" ? "Izarju" : "Marcu") : (o.paid_by === "izar" ? "Izar" : "Marc"), euro(o.v, lang))}</p>)}

      <h2>{t.list} <span className="muted small" style={{ fontWeight: 400 }}>· {t.out}: {euro(month.out, lang)}{month.inn ? ` · ${t.inn}: ${euro(month.inn, lang)}` : ""}</span></h2>
      <div className="box ledger">
        {rows.length ? rows.map(r => (
          <div className="li" key={`${r.kind}${r.id}`}>
            <span className="muted small" style={{ minWidth: 52 }}>{Number(r.day.slice(8))}. {Number(r.day.slice(5, 7))}.</span>
            <span className="tag">{r.kind === "out" ? catLabel(r.cat, lang) : incomeLabel(r.cat, lang)}</span>
            <span className="grow">{r.note || r.supplier || ""} <span className="muted small">· {r.kind === "out" ? paidLabel(r.how, lang) : r.how === "cash" ? t.cash : t.bank}{r.who ? ` · ${r.who}` : ""}</span></span>
            <b style={{ fontVariantNumeric: "tabular-nums", color: r.kind === "in" ? "var(--ok)" : undefined }}>{r.kind === "in" ? "+" : "−"}{euro(r.amount_cents, lang)}</b>
            <form action={r.kind === "out" ? deleteExpense : deleteIncome}><input type="hidden" name="id" value={r.id} /><button className="sbtn" data-confirm={lang === "sl" ? `Izbrišem ${euro(r.amount_cents, lang)}?` : `Delete ${euro(r.amount_cents, lang)}?`} aria-label={`${t.del} ${euro(r.amount_cents, lang)}`}>×</button></form>
          </div>
        )) : <p className="muted">{t.none}</p>}
      </div>
    </AdminShell>
  );
}
