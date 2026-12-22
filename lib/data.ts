import { unstable_cache } from "next/cache";
import { sql } from "./db";
import type { Hours, Lang, Product } from "./types";
import { addDaysISO, dowOfISO, nowInLjubljana } from "./format";

/** On the website: switched online, with a price, and (books) with a page count, so postage can be worked out. */
export const VISIBLE = sql`online and price_cents > 0 and (kind = 'merch' or coalesce(pages, 0) > 0)`;

/* Neon's network transfer is what costs (Marc, 13 Dec 2026: the free 5 GB/month ran out). So the whole product list is
 * read from the database once and kept: every admin save, sale and web order clears it at once (revalidateTag("products")),
 * and it is read again at most every 6 hours anyway. Pages take what they need from it instead of asking the database. */
const productList = unstable_cache(async () => [...await sql<Product[]>`
    select * from products where kind <> 'drink'   -- drinks are sold in the shop only (Marc, 22 Dec 2026)
    order by featured desc, hero_rank nulls last, (badge = 'new') desc, author, title`], ["products-all-13"], { tags: ["products"], revalidate: 21600 });
/** Same rule as VISIBLE, for the cached list. */
export const isVisible = (p: Product) => p.online && p.price_cents > 0 && (p.kind === "merch" || (p.pages ?? 0) > 0);

export async function getProducts(opts: { onlineOnly?: boolean } = {}) {
  const all = await productList();
  return opts.onlineOnly ? all.filter(isVisible) : all;
}

/** When each comic last came into the shop: the latest box it arrived in (by product or ISBN), or when it was added by hand
 *  from 12 Dec 2026 on. Everything loaded before that is the old shelf (stock counts, test data), not new arrivals. */
export async function getArrivals(): Promise<Map<number, number>> {
  const rows = await arrivalRows();
  const out = new Map<number, number>();
  for (const r of rows) { const t = new Date(r.at).getTime(); if (t > (out.get(r.id) ?? 0)) out.set(r.id, t); }
  return out;
}
const arrivalRows = unstable_cache(async () => [...await sql<{ id: number; at: string }[]>`
    select p.id, max(b.arrived_at) as at from products p
      join boxes b on b.status = 'arrived' and b.arrived_at is not null
      cross join lateral jsonb_array_elements(b.lines) l
      where ((l->>'product_id') = p.id::text or (coalesce(p.isbn, '') <> '' and l->>'isbn' = p.isbn))
        and coalesce((l->>'got')::int, (l->>'qty')::int, 0) > 0
      group by p.id
    union all
    select id, created_at from products where created_at >= '2026-12-12'`], ["arrivals"], { tags: ["products"], revalidate: 21600 });

export async function getProduct(slug: string) {
  return (await productList()).find(p => p.slug === slug);
}

/* Opening hours, closed days and the announcement bar: on every page, so kept too. Admin saves clear them ("site"). */
const hoursCached = unstable_cache(async () => [...await sql<Hours[]>`select * from hours order by dow`], ["hours-2"], { tags: ["site"], revalidate: 21600 });
const closuresCached = unstable_cache(async () => [...await sql<{ day: string; note: string }[]>`
  select to_char(day, 'YYYY-MM-DD') as day, note from closures where day >= current_date - 1 order by day`], ["closures"], { tags: ["site"], revalidate: 21600 });
const announcementCached = unstable_cache(async () => {
  const [row] = await sql<{ value: Record<string, string> }[]>`select value from settings where key = 'announcement'`;
  return row?.value || {};
}, ["announcement"], { tags: ["site"], revalidate: 21600 });

export async function getHours() {
  return hoursCached();
}

export async function getClosures(fromISO: string) {
  return (await closuresCached()).filter(c => c.day >= fromISO);
}

export async function getAnnouncement(lang: Lang) {
  return (await announcementCached())[lang] || "";
}

export type OpenState = {
  open: boolean;
  until?: string;
  next?: { offset: number; dow: number; opens: string };
  todayClosed: boolean;
};

/** Is the shop open right now, and if not, when does it next open? */
export function openState(hours: Hours[], closures: { day: string }[], d = new Date()): OpenState {
  const now = nowInLjubljana(d);
  const closed = new Set(closures.map(c => c.day));
  const today = hours.find(h => h.dow === now.dow);
  const todayClosed = closed.has(now.date) || !today?.is_open;
  const brk = today?.break_from && today?.break_to ? [today.break_from, today.break_to] : null;
  const onBreak = !!brk && now.time >= brk[0] && now.time < brk[1];
  if (today && !todayClosed && now.time >= today.opens && now.time < today.closes && !onBreak) {
    return { open: true, until: brk && now.time < brk[0] ? brk[0] : today.closes, todayClosed };
  }
  if (today && !todayClosed && onBreak) return { open: false, next: { offset: 0, dow: today.dow, opens: brk![1] }, todayClosed };
  for (let i = 0; i < 14; i++) {
    const iso = addDaysISO(now.date, i);
    const h = hours.find(x => x.dow === dowOfISO(iso));
    if (!h || !h.is_open || closed.has(iso)) continue;
    if (i === 0 && now.time >= h.opens) continue;
    return { open: false, next: { offset: i, dow: h.dow, opens: h.opens }, todayClosed };
  }
  return { open: false, todayClosed };
}

export async function shopStatus() {
  const now = nowInLjubljana();
  const [hours, closures] = await Promise.all([getHours(), getClosures(now.date)]);
  return { hours, closures, state: openState(hours, closures), today: now };
}

