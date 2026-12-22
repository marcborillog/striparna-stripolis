import { sql } from "@/lib/db";
import { DEFAULT_VAT, net, unitCost } from "@/lib/money";
import type { Lang } from "@/lib/types";

/** What the shop spends money on. Keep keys stable: they are stored in expenses.category. */
export const CATEGORIES: { key: string; sl: string; en: string }[] = [
  { key: "stock", sl: "Nakup stripov", en: "Buying comics" },
  { key: "rent", sl: "Najemnina", en: "Rent" },
  { key: "utilities", sl: "Elektrika, voda, internet", en: "Electricity, water, internet" },
  { key: "shipping", sl: "Pošta in embalaža", en: "Postage & packaging" },
  { key: "marketing", sl: "Oglasi in tisk", en: "Ads & printing" },
  { key: "events", sl: "Dogodki", en: "Events" },
  { key: "wages", sl: "Plače in honorarji", en: "Wages & fees" },
  { key: "fees", sl: "Bančni stroški", en: "Bank fees" },
  { key: "other", sl: "Drugo", en: "Other" },
];
export const catLabel = (key: string, lang: Lang) => CATEGORIES.find(c => c.key === key)?.[lang] ?? key;

/** Where money comes in. */
export const SOURCES = [
  { key: "shop_cash", sl: "Štacuna · gotovina", en: "Shop · cash" },
  { key: "shop_card", sl: "Štacuna · kartica", en: "Shop · card" },
  { key: "web_card", sl: "Splet · kartica", en: "Web · card" },
  { key: "web_pickup", sl: "Splet · plačano ob prevzemu", en: "Web · paid at pickup" },
] as const;

/** Money in that is not a sale. Keys stored in income.source. */
export const INCOME: { key: string; sl: string; en: string }[] = [
  { key: "events", sl: "Dogodki in sejmi", en: "Events & fairs" },
  { key: "grant", sl: "Subvencije", en: "Grants" },
  { key: "workshops", sl: "Delavnice", en: "Workshops" },
  { key: "other", sl: "Drugo", en: "Other" },
];
export const incomeLabel = (key: string, lang: Lang) => INCOME.find(c => c.key === key)?.[lang] ?? key;

/** Who paid an expense. Izar/Marc = out of their own pocket: the shop owes it back. */
export const PAID_BY: { key: string; sl: string; en: string }[] = [
  { key: "cash", sl: "Iz blagajne", en: "From the till" },
  { key: "bank", sl: "Z računa / kartice", en: "Bank or card" },
  { key: "izar", sl: "Izar (osebno)", en: "Izar (own money)" },
  { key: "marc", sl: "Marc (osebno)", en: "Marc (own money)" },
];
export const paidLabel = (key: string, lang: Lang) => PAID_BY.find(c => c.key === key)?.[lang] ?? (key === "card" ? PAID_BY[1][lang] : key);

/** Other income in [from, to). */
export async function otherIn(from: string | null, to: string | null) {
  return sql<{ day: string; source: string; amount_cents: number }[]>`
    select to_char(day,'YYYY-MM-DD') as day, source, amount_cents from income
    where (${from}::date is null or day >= ${from}::date) and (${to}::date is null or day < ${to}::date)`;
}

export type Period = "month" | "last" | "year" | "all";
export const PERIODS: Period[] = ["month", "last", "year", "all"];

/** [from, to) as ISO dates in Ljubljana time; null = no bound. */
export function range(p: Period, today: string): [string | null, string | null] {
  const [y, m] = today.split("-").map(Number);
  const iso = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, "0")}-01`;
  if (p === "month") return [iso(y, m), m === 12 ? iso(y + 1, 1) : iso(y, m + 1)];
  if (p === "last") return [m === 1 ? iso(y - 1, 12) : iso(y, m - 1), iso(y, m)];
  if (p === "year") return [iso(y, 1), iso(y + 1, 1)];
  return [null, null];
}

// Card fees on web payments are not in our database: estimated with Stripe's standard EEA rate.
const STRIPE_PCT = 1.5, STRIPE_FIXED = 25;
export const stripeFee = (cents: number) => Math.round(cents * STRIPE_PCT / 100 + STRIPE_FIXED);

type SaleRow = { order_id: number; day: string; channel: string; payment: string; qty: number; price_cents: number; product_id: number | null; title: string; kind: string | null; cost_cents: number | null; discount_pct: number | null; total_cents: number };

/** Money actually received: shop sales, card-paid web orders, and reservations once collected (done). */
export async function moneyIn(from: string | null, to: string | null) {
  return sql<SaleRow[]>`
    select o.id as order_id, to_char((o.created_at at time zone 'Europe/Ljubljana')::date, 'YYYY-MM-DD') as day, o.channel, o.payment, o.total_cents,
           oi.qty, oi.price_cents, oi.product_id, oi.title, p.kind,
           -- Real cost from an invoice first; else the estimate from Pinceel's price (Marc 2026-12-12). Worked out when the
           -- page loads, so a month's figures adjust by themselves once the invoice for a title arrives.
           coalesce(p.cost_cents, p.cost_est_cents) as cost_cents,
           -- Our own editions (Striparna / Stripolis): 55 % margin (Marc 2026-12-16; was 50 % from 2026-12-11).
           case when p.house then 55 else s.discount_pct end as discount_pct
    from order_items oi join orders o on o.id = oi.order_id
    left join products p on p.id = oi.product_id left join suppliers s on s.id = p.supplier_id
    where (o.channel = 'shop' and o.status = 'done'
        or o.channel <> 'shop' and o.payment = 'stripe' and o.status in ('paid','ready','done')
        or o.channel <> 'shop' and o.payment <> 'stripe' and o.status = 'done')
      and (${from}::date is null or (o.created_at at time zone 'Europe/Ljubljana')::date >= ${from}::date)
      and (${to}::date is null or (o.created_at at time zone 'Europe/Ljubljana')::date < ${to}::date)`;
}

export const sourceOf = (r: { channel: string; payment: string }) =>
  r.channel === "shop" ? (r.payment === "card" ? "shop_card" : "shop_cash") : r.payment === "stripe" ? "web_card" : "web_pickup";

export async function vatPct() {
  const [row] = await sql<{ value: number }[]>`select value from settings where key = 'vat_pct'`;
  return Number(row?.value ?? DEFAULT_VAT);
}

/** A till sale typed by hand that was a second-hand book ("Rabljena knjiga" / "Second-hand book" from the quick pick). */
export const SECOND_HAND = /rabljen|second[ -]?hand|segunda mano|antikvar/i;

/** Revenue, cost of the copies sold and gross profit for a set of sale rows. */
export function summarise(rows: SaleRow[], vat: number) {
  // Free-amount sales (no title) count as money in but not in the margin: we don't know what they cost.
  let rev = 0, netRev = 0, cogs = 0, units = 0, material = 0;
  for (const r of rows) {
    rev += r.qty * r.price_cents;
    // Marc 16 Dec 2026: second-hand books sold at the till cost us nothing, so they count at 100 % margin.
    if (!r.product_id && !SECOND_HAND.test(r.title || "")) continue;
    netRev += r.qty * net(r.price_cents, vat);
    const c = r.product_id ? r.qty * unitCost(r.price_cents, r.cost_cents, r.discount_pct, vat) : 0;
    // Drinks (Marc, 22 Dec 2026): what the ones sold cost us, on its own line ("material"); the rest is comics.
    if (r.kind === "drink") material += c; else cogs += c;
    units += r.qty;
  }
  return { rev, netRev, cogs, material, units, gross: netRev - cogs - material, margin: netRev ? (netRev - cogs - material) / netRev : 0 };
}

/** Material outside the till's sales in [from, to): bottles marked finished (their whole price) and drinks taken off the stock by hand (Marc, 22 Dec 2026). */
export async function bottlesFinished(from: string | null, to: string | null) {
  const [r] = await sql<{ v: number }[]>`select coalesce(sum(cost_cents), 0)::int as v from bottles
    where finished_at is not null
      and (${from}::date is null or (finished_at at time zone 'Europe/Ljubljana')::date >= ${from}::date)
      and (${to}::date is null or (finished_at at time zone 'Europe/Ljubljana')::date < ${to}::date)`;
  // + drinks that left the stock without a sale (we drank them, one broke): lowered by hand in Expenses.
  const [u] = await sql<{ v: number }[]>`select coalesce(sum(cost_cents), 0)::int as v from drink_used
    where (${from}::date is null or (at at time zone 'Europe/Ljubljana')::date >= ${from}::date)
      and (${to}::date is null or (at at time zone 'Europe/Ljubljana')::date < ${to}::date)`;
  return (r?.v ?? 0) + (u?.v ?? 0);
}

/** Cash that should be in the till: last count + cash sales and cash income since − expenses paid from the till since. */
export async function cashNow() {
  const [c] = await sql<{ counted: number | null; at: string | null; sales: number; income: number; spent: number }[]>`
    with last as (select amount_cents, created_at from balances where kind = 'cash' order by created_at desc limit 1)
    select (select amount_cents from last) as counted,
           (select to_char(created_at at time zone 'Europe/Ljubljana', 'DD. MM. HH24:MI') from last) as at,
           (select coalesce(sum(total_cents),0)::int from orders where channel = 'shop' and payment = 'cash' and status = 'done' and created_at > coalesce((select created_at from last), '-infinity')) as sales,
           (select coalesce(sum(amount_cents),0)::int from income where paid_to = 'cash' and created_at > coalesce((select created_at from last), '-infinity')) as income,
           (select coalesce(sum(amount_cents),0)::int from expenses where paid_by = 'cash' and created_at > coalesce((select created_at from last), '-infinity')) as spent`;
  return { ...c, expected: c.counted === null ? null : c.counted + c.sales + c.income - c.spent };
}
