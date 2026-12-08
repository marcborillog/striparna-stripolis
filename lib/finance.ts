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
           oi.qty, oi.price_cents, oi.product_id, oi.title, p.kind, p.cost_cents, s.discount_pct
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

/** Revenue, cost of the copies sold and gross profit for a set of sale rows. */
export function summarise(rows: SaleRow[], vat: number) {
  let rev = 0, netRev = 0, cogs = 0, units = 0;
  for (const r of rows) {
    rev += r.qty * r.price_cents;
    netRev += r.qty * net(r.price_cents, vat);
    cogs += r.qty * unitCost(r.price_cents, r.cost_cents, r.discount_pct, vat);
    units += r.qty;
  }
  return { rev, netRev, cogs, units, gross: netRev - cogs, margin: netRev ? (netRev - cogs) / netRev : 0 };
}
