import Link from "next/link";
import { sql } from "@/lib/db";
import { euro, nowInLjubljana } from "@/lib/format";
import { bottlesFinished, moneyIn, range, sourceOf, stripeFee, summarise, vatPct } from "@/lib/finance";
import { AdminShell, adminLang, adminUser } from "@/components/AdminShell";
import { saveFixed } from "./actions";

export const dynamic = "force-dynamic";
const HEADS = 2; // Izar and Marc share what is left after the fixed costs

const T = {
  sl: {
    hi: (n: string) => (n ? `Živjo, ${n}.` : "Živjo."), month: "Ta mesec", last: "Prejšnji mesec",
    sell: "Prodaj strip", upload: "Naloži račun",
    covered: (f: string) => `${f} pokrito ✓`, profit: "Dobiček", perHead: "na osebo", missing: (f: string) => `Do ${f} manjka še`, of: "pokrito",
    sales: "Prodaja", cash: "gotovina (blagajna)", bank: "banka (kartica + splet)", vat: "DDV", cogs: "Kaj so nas stali prodani stripi (s prevozom)", material: "Kaj nas je stal prodani material (pijača)", fees: "Provizije Stripe (ocena)",
    earned: "Zaslužek", fixed: "Najemnina + računi", result: "Ostane", toCover: "Do pokritja fiksnih stroškov še",
    shouldHave: "Ta mesec bi moralo priti", inCash: "v blagajno", inBank: "na banko", paidBoxes: "plačani računi (banka)",
    boxes: "Paketi", onWay: (n: number) => `${n} na poti`, toPay: "za plačati", none: "ni nič odprtega",
    settings: "Nastavitve", fixedL: "Fiksni stroški na mesec (€)", vatL: "DDV na prodajo (%)", vatHint: "Vprašaj Izarja, ali Zavod obračunava DDV. Do takrat 0 %.", save: "Shrani",
    note: "Pri stripih iz starih zalog je nabavna cena ocena (rabat dobavitelja).",
  },
  en: {
    hi: (n: string) => (n ? `Hi, ${n}.` : "Hi."), month: "This month", last: "Last month",
    sell: "Sell a comic", upload: "Upload invoice",
    covered: (f: string) => `${f} covered ✓`, profit: "Profit", perHead: "per head", missing: (f: string) => `Still missing to reach ${f}`, of: "covered",
    sales: "Sales", cash: "cash (till)", bank: "bank (card + web)", vat: "VAT", cogs: "What the comics sold cost us (incl. transport)", material: "What the material sold cost us (drinks)", fees: "Stripe fees (estimate)",
    earned: "Earned", fixed: "Rent + bills", result: "Left over", toCover: "Still to cover the fixed costs",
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
  const [sales, [fixedRow], [boxes], [paid], runningOut, slow] = await Promise.all([
    moneyIn(from, to),
    sql<{ value: number }[]>`select value from settings where key = 'fixed_monthly'`,
    sql<{ coming: number; unpaid: number; due: string | null }[]>`select count(*) filter (where status = 'coming')::int as coming,
      coalesce(sum(total_cents) filter (where paid_at is null),0)::int as unpaid, to_char(min(due_date) filter (where paid_at is null),'DD. MM.') as due from boxes`,
    sql<{ v: number }[]>`select coalesce(sum(total_cents),0)::int as v from boxes where paid_at >= ${from}::date and paid_at < ${to}::date`,
    // Selling, and almost gone: the list for the next order from Pinceel.
    sql<{ id: number; title: string; stock: number; sold: number }[]>`
      select p.id, p.title, p.stock, s.sold from products p join (
        select oi.product_id, sum(oi.qty)::int as sold from order_items oi join orders o on o.id = oi.order_id
        where o.status not in ('cancelled', 'pending_payment') and o.created_at > now() - interval '90 days' and oi.product_id is not null group by 1
      ) s on s.product_id = p.id
      where p.stock <= 1 and p.kind not in ('merch', 'drink') order by s.sold desc, p.stock, p.title limit 8`,
    // On the shelf for 60+ days without a sale: post it, put it in the surprise box, or make a pack.
    sql<{ id: number; title: string; stock: number; days: number }[]>`
      select p.id, p.title, p.stock, (now()::date - coalesce(l.at, p.created_at)::date) as days from products p left join (
        select oi.product_id, max(o.created_at) as at from order_items oi join orders o on o.id = oi.order_id
        where o.status not in ('cancelled', 'pending_payment') and oi.product_id is not null group by 1
      ) l on l.product_id = p.id
      where p.stock > 0 and p.kind not in ('merch', 'drink') and coalesce(l.at, p.created_at) < now() - interval '60 days'
      order by days desc, p.title limit 8`,
  ]);
  const fixed = Number(fixedRow?.value ?? 60000);
  // Material = drinks sold by the unit (beer) + bottles finished this period (Coca-Cola, tonic… for glasses and cocktails).
  const s0 = summarise(sales, vat);
  const s = { ...s0, material: s0.material + await bottlesFinished(from, to) };
  const cash = sales.filter(r => ["shop_cash", "web_pickup"].includes(sourceOf(r))).reduce((a, r) => a + r.qty * r.price_cents, 0);
  const bank = s.rev - cash;
  const cards = new Map<number, number>(); for (const r of sales) if (sourceOf(r) === "web_card") cards.set(r.order_id, r.total_cents);
  const fees = [...cards.values()].reduce((a, v) => a + stripeFee(v), 0);
  const vatPart = s.rev - s.rev / (1 + vat / 100);
  const earned = s.rev - vatPart - s.cogs - s.material - fees;
  const left = earned - fixed;
  const e = (c: number) => euro(Math.round(c), lang);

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

      <div className="box">
        <div className="li"><span className="grow"><b>{t.sales}</b></span><b>{e(s.rev)}</b></div>
        <div className="li sub"><span className="grow">· {t.cash}</span><span>{e(cash)}</span></div>
        <div className="li sub"><span className="grow">· {t.bank}</span><span>{e(bank)}</span></div>
        {vat > 0 && <div className="li"><span className="grow">− {t.vat} {vat} %</span><span>{e(vatPart)}</span></div>}
        <div className="li"><span className="grow">− {t.cogs}</span><span>{e(s.cogs)}</span></div>
        <div className="li"><span className="grow">− {t.material}</span><span>{e(s.material)}</span></div>
        {fees > 0 && <div className="li"><span className="grow">− {t.fees}</span><span>{e(fees)}</span></div>}
        <div className="li"><span className="grow"><b>= {t.earned}</b></span><b>{e(earned)}</b></div>
        <div className="li"><span className="grow">− {t.fixed}</span><span>{e(fixed)}</span></div>
        {left >= 0
          ? <div className="li"><span className="grow"><b>= {t.profit}</b> <span className="muted small">· {e(left / HEADS)} {t.perHead}</span></span><b>{e(left)}</b></div>
          : <div className="li"><span className="grow">{t.toCover}</span><span>{e(-left)}</span></div>}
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

      <div className="cols2">
        <div className="box">
          <h2>{lang === "sl" ? "Zmanjkuje (naroči)" : "Running out (reorder)"}</h2>
          <p className="muted small" style={{ marginTop: 0 }}>{lang === "sl" ? "Prodajali so se v zadnjih 90 dneh, na polici je 0 ali 1." : "Sold in the last 90 days, 0 or 1 left on the shelf."}</p>
          {runningOut.length === 0 && <p className="muted">{lang === "sl" ? "Nič ne zmanjkuje." : "Nothing is running out."}</p>}
          {runningOut.map(r => <div className="li" key={r.id}><Link className="grow" href={`/admin/inventory/${r.id}?back=${encodeURIComponent("/admin")}`}>{r.title}</Link><span className="small muted">{lang === "sl" ? `prodano ${r.sold}` : `sold ${r.sold}`} · </span><b className={r.stock <= 0 ? "out" : ""}>{r.stock}</b></div>)}
        </div>
        <div className="box">
          <h2>{lang === "sl" ? "Ne gre v prodajo" : "Not moving"}</h2>
          <p className="muted small" style={{ marginTop: 0 }}>{lang === "sl" ? "Na polici 60+ dni brez prodaje: objavi, daj v skrivnostno darilo ali naredi paket." : "On the shelf 60+ days without a sale: post it, put it in the surprise gift or make a pack."}</p>
          {slow.length === 0 && <p className="muted">{lang === "sl" ? "Zaenkrat nič (šteje od 60. dne naprej)." : "Nothing yet (it counts from day 60)."}</p>}
          {slow.map(r => <div className="li" key={r.id}><Link className="grow" href={`/admin/inventory/${r.id}?back=${encodeURIComponent("/admin")}`}>{r.title}</Link><span className="small muted">{r.days} {lang === "sl" ? "dni" : "days"} · {r.stock}×</span></div>)}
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
