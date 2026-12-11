import { sql } from "./db";
import type { Hours, Lang, Product } from "./types";
import { addDaysISO, dowOfISO, nowInLjubljana } from "./format";

/** On the website: switched online, with a price, and (books) with a page count, so postage can be worked out. */
export const VISIBLE = sql`online and price_cents > 0 and (kind = 'merch' or coalesce(pages, 0) > 0)`;

export async function getProducts(opts: { onlineOnly?: boolean } = {}) {
  const rows = await sql<Product[]>`
    select * from products ${opts.onlineOnly ? sql`where ${VISIBLE}` : sql``}
    order by featured desc, hero_rank nulls last, (badge = 'new') desc, author, title`;
  return rows;
}

export async function getProduct(slug: string) {
  const [p] = await sql<Product[]>`select * from products where slug = ${slug}`;
  return p;
}

export async function getHours() {
  return sql<Hours[]>`select * from hours order by dow`;
}

export async function getClosures(fromISO: string) {
  return sql<{ day: string; note: string }[]>`select to_char(day, 'YYYY-MM-DD') as day, note from closures where day >= ${fromISO} order by day`;
}

export async function getAnnouncement(lang: Lang) {
  const [row] = await sql<{ value: Record<string, string> }[]>`select value from settings where key = 'announcement'`;
  return row?.value?.[lang] || "";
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
  if (today && !todayClosed && now.time >= today.opens && now.time < today.closes) {
    return { open: true, until: today.closes, todayClosed };
  }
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

/** Product ids from the latest Pinceel boxes that arrived, newest box first (feeds "Fresh on the shelf"). */
export async function freshFromBoxes(limit = 3): Promise<number[]> {
  const rows = await sql<{ lines: { product_id?: number; got?: number }[] }[]>`
    select lines from boxes where status = 'arrived' order by arrived_at desc nulls last, id desc limit ${limit}`.catch(() => []);
  const ids: number[] = [];
  for (const r of rows) for (const l of r.lines || []) if (l.product_id && (l.got ?? 1) > 0 && !ids.includes(l.product_id)) ids.push(l.product_id);
  return ids;
}
