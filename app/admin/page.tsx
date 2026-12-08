import Link from "next/link";
import { sql } from "@/lib/db";
import { euro, nowInLjubljana } from "@/lib/format";
import { moneyIn, range, sourceOf, stripeFee, summarise, vatPct } from "@/lib/finance";
import { AdminShell, adminLang, adminUser } from "@/components/AdminShell";
import { saveFixed } from "./actions";

export const dynamic = "force-dynamic";
const HEADS = 2; // Izar and Marc share what is left after the fixed costs

const T = {
  sl: {
    hi: (n: string) => (n ? `Živjo, ${n}.` : "Živjo."), month: "Ta mesec", last: "Prejšnji mesec",
    sell: "Prodaj strip", upload: "Naloži račun",
    covered: (f: string) => `${f} pokrito ✓`, profit: "Dobiček", perHead: "na osebo", missing: (f: string) => `Do ${f} manjka še`, of: "pokrito",
    sales: "Prodaja", cash: "gotovina (blagajna)", bank: "banka (kartica + splet)", vat: "DDV", cogs: "Kaj so nas stali prodani stripi (s prevozom)", fees: "Provizije Stripe (ocena)",
    earned: "Zaslužek", fixed: "Najemnina + računi", result: "Ostane",
    shouldHave: "Ta mesec bi moralo priti", inCash: "v blagajno", inBank: "na banko", paidBoxes: "plačani računi (banka)",
    boxes: "Paketi", onWay: (n: number) => `${n} na poti`, toPay: "za plačati", none: "ni nič odprtega",
    settings: "Nastavitve", fixedL: "Fiksni stroški na mesec (€)", vatL: "DDV na prodajo (%)", vatHint: "Vprašaj Izarja, ali Zavod obračunava DDV. Do takrat 0 %.", save: "Shrani",
    note: "Pri stripih iz starih zalog je nabavna cena ocena (rabat dobavitelja).",
  },
  en: {
    hi: (n: string) => (n ? `Hi, ${n}.` : "Hi."), month: "This month", last: "Last month",
    sell: "Sell a comic", upload: "Upload invoice",
    covered: (f: string) => `${f} covered ✓`, profit: "Profit", perHead: "per head", missing: (f: string) => `Still missing to reach ${f}`, of: "covered",
    sales: "Sales", cash: "cash (till)", bank: "bank (card + web)", vat: "VAT", cogs: "What the comics sold cost us (incl. transport)", fees: "Stripe fees (estimate)",
    earned: "Earned", fixed: "Rent + bills", result: "Left over",
    shouldHave: "This month should have gone", inCash: "into the till", inBank: "into the bank", paidBoxes: "invoices paid (bank)",
    boxes: "Boxes", onWay: (n: number) => `${n} on the way`, toPay: "to pay", none: "nothing open",
    settings: "Settings", fixedL: "Fixed costs per month (€)", vatL: "VAT on sales (%)", vatHint: "Ask Izar whether the Zavod charges VAT. 0 % until then.", save: "Save",
    note: "For comics from the old stock, the cost is an estimate (supplier discount).",
  },
};

export default async function Money({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const lang = await adminLang();
  const t = T[lang];
  const period = (await searchParams).p === "last" ? "last" : "month";
  const [from, to] = range(period, nowInLjubljana().date);
  const vat = await vatPct();
  const [sales, [fixedRow], [boxes], [paid]] = await Promise.all([
    moneyIn(from, to),
    sql<{ value: number }[]>`select value from settings where key = 'fixed_monthly'`,
    sql<{ coming: number; unpaid: number; due: string | null }[]>`select count(*) filter (where status = 'coming')::int as coming,
      coalesce(sum(total_cents) filter (where paid_at is null),0)::int as unpaid, to_char(min(due_date) filter (where paid_at is null),'DD. MM.') as due from boxes`,
    sql<{ v: number }[]>`select coalesce(sum(total_cents),0)::int as v from boxes where paid_at >= ${from}::date and paid_at < ${to}::date`,
  ]);
  const fixed = Number(fixedRow?.value ?? 73000);
  const s = summarise(sales, vat);
  const cash = sales.filter(r => ["shop_cash", "web_pickup"].includes(sourceOf(r))).reduce((a, r) => a + r.qty * r.price_cents, 0);
  const bank = s.rev - cash;
  const cards = new Map<number, number>(); for (const r of sales) if (sourceOf(r) === "web_card") cards.set(r.order_id, r.total_cents);
  const fees = [...cards.values()].reduce((a, v) => a + stripeFee(v), 0);
  const vatPart = s.rev - s.rev / (1 + vat / 100);
  const earned = s.rev - vatPart - s.cogs - fees;
  const left = earned - fixed;
  const e = (c: number) => euro(Math.round(c), lang);
  const pctCovered = Math.max(0, Math.min(100, Math.round((earned / fixed) * 100)));

  return (
    <AdminShell active="">
      <div className="money-head">
        <h1>{t.hi((await adminUser()) || "")}</h1>
        <nav className="seg" aria-label="Period">
          <Link href="/admin" aria-current={period === "month" ? "true" : undefined}>{t.month}</Link>
          <Link href="/admin?p=last" aria-current={period === "last" ? "true" : undefined}>{t.last}</Link>
        </nav>
      </div>

      <div className="actions3 two">
        <Link className="act" href="/admin/till"><b>＋</b>{t.sell}</Link>
        <Link className="act" href="/admin/boxes"><b>↥</b>{t.upload}</Link>
      </div>

      <div className="box result">
        {left >= 0 ? (
          <>
            <span className="pos">{t.covered(e(fixed))}</span>
            <span className="big pos">{t.profit}: {e(left)}</span>
            <span>→ <b>{e(left / HEADS)}</b> {t.perHead} (Izar, Marc)</span>
          </>
        ) : (
          <>
            <span>{t.missing(e(fixed))}</span>
            <span className="big hot">{e(-left)}</span>
            <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${pctCovered}%` }} /></div>
            <span className="muted small">{pctCovered} % {t.of}</span>
          </>
        )}
      </div>

      <div className="box">
        <div className="li"><span className="grow"><b>{t.sales}</b></span><b>{e(s.rev)}</b></div>
        <div className="li sub"><span className="grow">· {t.cash}</span><span>{e(cash)}</span></div>
        <div className="li sub"><span className="grow">· {t.bank}</span><span>{e(bank)}</span></div>
        {vat > 0 && <div className="li"><span className="grow">− {t.vat} {vat} %</span><span>{e(vatPart)}</span></div>}
        <div className="li"><span className="grow">− {t.cogs}</span><span>{e(s.cogs)}</span></div>
        {fees > 0 && <div className="li"><span className="grow">− {t.fees}</span><span>{e(fees)}</span></div>}
        <div className="li"><span className="grow"><b>= {t.earned}</b></span><b>{e(earned)}</b></div>
        <div className="li"><span className="grow">− {t.fixed}</span><span>{e(fixed)}</span></div>
        <div className="li"><span className="grow"><b>= {t.result}</b></span><b className={left < 0 ? "hot" : "pos"}>{e(left)}</b></div>
      </div>

      <div className="cols2">
        <div className="box">
          <h2>{t.shouldHave}</h2>
          <div className="li"><span className="grow">{t.inCash}</span><b>{e(cash)}</b></div>
          <div className="li"><span className="grow">{t.inBank}</span><b>{e(bank - fees)}</b></div>
          {paid.v > 0 && <div className="li"><span className="grow">− {t.paidBoxes}</span><span>{e(paid.v)}</span></div>}
        </div>
        <div className="box">
          <h2><Link href="/admin/boxes" style={{ textDecoration: "none" }}>{t.boxes} →</Link></h2>
          {boxes.coming === 0 && boxes.unpaid === 0 && <p className="muted">{t.none}</p>}
          {boxes.coming > 0 && <div className="li"><span className="grow">{t.onWay(boxes.coming)}</span></div>}
          {boxes.unpaid > 0 && <div className="li"><span className="grow">{t.toPay}{boxes.due ? ` (${boxes.due})` : ""}</span><b className="hot">{e(boxes.unpaid)}</b></div>}
        </div>
      </div>

      <details className="box settings" id="settings">
        <summary>{t.settings}</summary>
        <form action={saveFixed} style={{ display: "grid", gap: 10, marginTop: 10, maxWidth: 360 }}>
          <label className="small">{t.fixedL}<input className="ainput" name="fixed" inputMode="decimal" defaultValue={(fixed / 100).toFixed(2).replace(".", ",")} /></label>
          <label className="small">{t.vatL}<input className="ainput" name="vat" inputMode="decimal" defaultValue={vat} /></label>
          <p className="muted small" style={{ margin: 0 }}>{t.vatHint}</p>
          <button className="sbtn dark" style={{ justifySelf: "start" }}>{t.save}</button>
        </form>
      </details>
      <p className="muted small">{t.note}</p>
    </AdminShell>
  );
}
