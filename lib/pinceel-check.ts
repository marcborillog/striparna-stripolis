import { sql } from "@/lib/db";
import { pinceelFindAll, type PinceelHit } from "@/lib/pinceel";
import { mailReady, notifyTo, sendMail } from "@/lib/mail";

/**
 * The Pinceel stock check behind Admin → Stock → Restock (Marc, 16–17 Dec 2026), shared by the "Check" button and the
 * weekly run (Mondays, Vercel cron → /api/cron/pinceel). The weekly run emails us what changed at Pinceel for the
 * titles in Missing and Last copy since the last check; a check we ran ourselves with the button needs no email,
 * so the weekly run compares with whichever check came last.
 */
export type CheckItem = { state: string; price_cents: number | null; isbn?: string; title?: string; via?: string; other?: string };

/** Sold out, or (Marc, 16 Dec) down to the last copy; foreign comics with an ISBN; not Slovenian publishers or our own
 *  editions; not on order; not in a box that is on its way. Titles added from the search box are here too (min_stock 1). */
export async function restockRows() {
  return sql<{ id: number; isbn: string; title: string; author: string; stock: number; min_stock: number }[]>`
    select p.id, p.isbn, p.title, p.author, p.stock, p.min_stock from products p left join suppliers s on s.id = p.supplier_id
    where (p.stock < p.min_stock or (p.stock = 1 and p.min_stock >= 1)) and p.on_order = 0 and p.isbn ~ '^[0-9]{13}$'
      and coalesce(s.name, '') !~* 'sloven|stripolis' and coalesce(p.house, false) = false
      and not exists (select 1 from boxes b, jsonb_array_elements(b.lines) l where b.status = 'coming' and l->>'isbn' = p.isbn)`;
}

export const checkItem = (h: PinceelHit): CheckItem => ({ state: h.state, price_cents: h.price_cents, isbn: h.isbn, title: h.title, via: h.via, other: h.other });

/** Look up every restock title at Pinceel and store the result (the Restock page shows it). A lookup that failed keeps
 *  the last known answer, so a Pinceel hiccup never looks like a change. */
export async function runPinceelCheck() {
  const [rows, [prevRow]] = await Promise.all([
    restockRows(),
    sql<{ value: { items: Record<string, CheckItem> } }[]>`select value from settings where key = 'pinceel_check'`,
  ]);
  const prev = prevRow?.value?.items || {};
  const hits = await pinceelFindAll(rows);
  const items: Record<string, CheckItem> = Object.fromEntries(rows.map(r => {
    const h = hits.get(r.isbn)!;
    return [r.id, h.state === "error" && prev[r.id] ? prev[r.id] : checkItem(h)];
  }));
  await sql`insert into settings values ('pinceel_check', ${sql.json({ at: new Date().toISOString(), items })}) on conflict (key) do update set value = excluded.value`;
  return { rows, items, prev };
}

/**
 * The weekly run: check Missing and Last copy at Pinceel (the Restock page shows the result). The email only lists
 * what we have none of on the shelf, haven't ordered yet (not sent, not in the cart) and Pinceel has back in stock
 * since the last check (Marc, 21 Dec 2026). Nothing like that: no email.
 */
export async function weeklyPinceel() {
  const { rows, items, prev } = await runPinceelCheck();
  // Already in a Pinceel cart that hasn't been sent: we've as good as ordered it.
  const inCart = new Set((await sql<{ id: number }[]>`select distinct (l->>'product_id')::int as id from purchase_orders po, jsonb_array_elements(po.lines) l
    where po.status = 'draft' and l->>'product_id' is not null`).map(r => r.id));
  type L = { title: string; isbn: string; price_cents: number | null; shelf: number };
  const nowIn: L[] = [];
  for (const r of rows) {
    const h = items[r.id], was = prev[r.id]?.state;
    if (!h || h.state === "error" || was === "error") continue;
    const line: L = { title: `${r.author ? r.author + ": " : ""}${r.title}${h.via === "title" && h.title ? ` (Pinceel: ${h.title})` : ""}`, isbn: h.isbn || r.isbn, price_cents: h.price_cents, shelf: r.stock };
    if (r.stock > 0 || inCart.has(r.id)) continue;   // Last copy, or already in the cart: not in the email
    if (h.state === "stock" && was !== "stock") nowIn.push(line);
  }
  let mailed = false;
  if (nowIn.length && mailReady()) {
    const eur = (c: number | null) => (c ? ` · ${(c / 100).toFixed(2).replace(".", ",")} €` : "");
    const list = (ls: L[]) => ls.map(b => `- ${b.title} (ISBN ${b.isbn})${eur(b.price_cents)}`).join("\n");
    const body = [
      `Tedenski pregled pri Pinceelu / Weekly Pinceel check.`,
      `\nPošlo pri nas, zdaj spet na zalogi pri Pinceelu / Sold out here, now back in stock at Pinceel:\n${list(nowIn)}`,
      `\nV košarico jih dodaš tu / Add them to the cart here:\nhttps://striparnastripolis.com/admin/supply`,
    ].filter(Boolean).join("\n");
    const subject = `Pinceel: ${nowIn.length} spet na zalogi / back in stock`;
    try { await sendMail(notifyTo(), subject, body, false); mailed = true; }
    catch (e) { console.error("weeklyPinceel mail", e); }
  }
  await sql`insert into settings values ('pinceel_weekly', ${sql.json({ at: new Date().toISOString(), checked: rows.length, in: nowIn.length, mailed })}) on conflict (key) do update set value = excluded.value`;
  return { checked: rows.length, back: nowIn, mailed };
}
