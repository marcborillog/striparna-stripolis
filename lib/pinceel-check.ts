import { sql } from "@/lib/db";
import { pinceelFind, pinceelFindAll, type PinceelHit } from "@/lib/pinceel";
import { mailReady, notifyTo, sendMail } from "@/lib/mail";

/**
 * The Pinceel stock check behind Admin → Stock → Restock (Marc, 16–17 Dec 2026), shared by the "Check" button and the
 * weekly run (Mondays, Vercel cron → /api/cron/pinceel), which emails us when something we're out of, or something on
 * the reminder list, is back in stock at Pinceel.
 */
export type CheckItem = { state: string; price_cents: number | null; isbn?: string; title?: string; via?: string; other?: string };
export type Watch = { id: number; isbn: string; title: string; product_id: number | null; added_by: string; last_state: string; created: string };

/** Sold out, or (Marc, 16 Dec) down to the last copy; foreign comics with an ISBN; not Slovenian publishers or our own
 *  editions; not on order; not in a box that is on its way. */
export async function restockRows() {
  return sql<{ id: number; isbn: string; title: string; author: string; stock: number }[]>`
    select p.id, p.isbn, p.title, p.author, p.stock from products p left join suppliers s on s.id = p.supplier_id
    where (p.stock < p.min_stock or (p.stock = 1 and p.min_stock >= 1)) and p.on_order = 0 and p.isbn ~ '^[0-9]{13}$'
      and coalesce(s.name, '') !~* 'sloven|stripolis' and coalesce(p.house, false) = false
      and not exists (select 1 from boxes b, jsonb_array_elements(b.lines) l where b.status = 'coming' and l->>'isbn' = p.isbn)`;
}

const item = (h: PinceelHit): CheckItem => ({ state: h.state, price_cents: h.price_cents, isbn: h.isbn, title: h.title, via: h.via, other: h.other });

/** Look up every restock title and every reminder at Pinceel and store the result (the Restock page shows it). */
export async function runPinceelCheck() {
  const [rows, watch] = await Promise.all([
    restockRows(),
    sql<Watch[]>`select id, isbn, title, product_id, added_by, last_state, to_char(created_at,'DD. MM.') as created from pinceel_watch order by id`,
  ]);
  const hits = await pinceelFindAll(rows);
  const items = Object.fromEntries(rows.map(r => [r.id, item(hits.get(r.isbn)!)]));
  await sql`insert into settings values ('pinceel_check', ${sql.json({ at: new Date().toISOString(), items })}) on conflict (key) do update set value = excluded.value`;
  // Reminders: by the exact ISBN we chose (Pinceel's).
  const watchState = new Map<number, PinceelHit>();
  for (const w of watch) {
    const h = await pinceelFind({ isbn: w.isbn, title: w.title, author: "" });
    watchState.set(w.id, h);
    if (h.state !== "error") await sql`update pinceel_watch set last_state = ${h.state}, last_checked = now() where id = ${w.id}`;
  }
  return { rows, items, watch, watchState };
}

/**
 * The weekly run: check, then email the shop what is in stock at Pinceel now and wasn't at last week's run
 * (sold-out titles, 0 on our shelf, and the reminder list). Compared with the last weekly run, not the last click
 * on "Check", so a click in between never swallows the email.
 */
export async function weeklyPinceel() {
  const [[weekRow], [checkRow]] = await Promise.all([
    sql<{ value: { stock?: string[] } }[]>`select value from settings where key = 'pinceel_weekly'`,
    sql<{ value: { items: Record<string, CheckItem> } }[]>`select value from settings where key = 'pinceel_check'`,
  ]);
  // First run ever: last check is the baseline, so the first email isn't everything Pinceel has.
  const before = new Set(weekRow?.value?.stock ?? Object.entries(checkRow?.value?.items || {}).filter(([, v]) => v.state === "stock").map(([k]) => `p${k}`));
  const { rows, items, watch, watchState } = await runPinceelCheck();
  const now: string[] = [];
  const back: { title: string; isbn: string; price_cents: number | null; why: "out" | "watch" }[] = [];
  for (const r of rows) {
    const h = items[r.id];
    if (h.state !== "stock") continue;
    now.push(`p${r.id}`);
    if (r.stock <= 0 && !before.has(`p${r.id}`)) back.push({ title: `${r.author ? r.author + ": " : ""}${r.title}${h.via === "title" && h.title ? ` (Pinceel: ${h.title})` : ""}`, isbn: h.isbn || r.isbn, price_cents: h.price_cents, why: "out" });
  }
  for (const w of watch) {
    const h = watchState.get(w.id)!;
    if (h.state !== "stock") continue;
    now.push(`w${w.isbn}`);
    if (!before.has(`w${w.isbn}`) && !back.some(b => b.isbn === w.isbn)) back.push({ title: w.title, isbn: w.isbn, price_cents: h.price_cents, why: "watch" });
  }
  let mailed = false;
  if (back.length && mailReady()) {
    const eur = (c: number | null) => (c ? ` · ${(c / 100).toFixed(2).replace(".", ",")} €` : "");
    const list = (why: "out" | "watch") => back.filter(b => b.why === why).map(b => `- ${b.title} (ISBN ${b.isbn})${eur(b.price_cents)}`).join("\n");
    const out = list("out"), wl = list("watch");
    const body = [
      `Pinceel ima spet na zalogi / Pinceel has these back in stock:`,
      wl && `\nS seznama opomnikov / From the reminder list:\n${wl}`,
      out && `\nPošlo pri nas / Sold out here:\n${out}`,
      `\nV košarico jih dodaš tu / Add them to the cart here:\nhttps://striparnastripolis.com/admin/supply`,
    ].filter(Boolean).join("\n");
    try { await sendMail(notifyTo(), `Pinceel: ${back.length} spet na zalogi / back in stock`, body, false); mailed = true; }
    catch (e) { console.error("weeklyPinceel mail", e); }
  }
  await sql`insert into settings values ('pinceel_weekly', ${sql.json({ at: new Date().toISOString(), checked: rows.length + watch.length, back: back.length, mailed, stock: back.length && !mailed ? [...before] : now })}) on conflict (key) do update set value = excluded.value`;
  return { checked: rows.length + watch.length, back, mailed };
}
