"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { sql } from "@/lib/db";
import { COOKIE, isAdmin, makeSession, verifySession } from "@/lib/auth";
import { checkPassword, setPassword } from "@/lib/passwords";
import { euro, nowInLjubljana } from "@/lib/format";
import { estimateGrams } from "@/lib/shipping";
import { cleanInvoiceTitle } from "@/lib/match";
import { teaser } from "@/components/ProductCard";
import { sendMail } from "@/lib/mail";
import type { Line } from "@/lib/order-mail";
import { putBackStock, takeStock } from "@/lib/orders";

async function guard() {
  const c = (await cookies()).get(COOKIE)?.value;
  if (!(await verifySession(c))) redirect("/admin/login");
}
const s = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);
const n = (f: FormData, k: string) => Number(f.get(k) || 0);
const done = (...paths: string[]) => { revalidateTag("products"); revalidateTag("site"); for (const p of paths) revalidatePath(p); };

/* ---------- session ---------- */
export async function login(_: { error?: string }, f: FormData): Promise<{ error?: string }> {
  const user = s(f, "user", 20);
  if (!isAdmin(user) || !(await checkPassword(user, s(f, "password", 200)))) return { error: "wrong" };
  const { value, maxAge } = await makeSession(user);
  (await cookies()).set(COOKIE, value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge, path: "/" });
  redirect("/admin");
}
export async function changePassword(f: FormData) {
  await guard();
  const user = await verifySession((await cookies()).get(COOKIE)?.value);
  if (!user) redirect("/admin/login");
  const next = s(f, "next", 200);
  if (!(await checkPassword(user, s(f, "current", 200)))) redirect("/admin/password?err=current");
  if (next.length < 8) redirect("/admin/password?err=short");
  if (next !== s(f, "again", 200)) redirect("/admin/password?err=match");
  await setPassword(user, next);
  redirect("/admin/password?ok=1");
}
export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/admin/login");
}
export async function setAdminLang(f: FormData) {
  (await cookies()).set("admin_lang", s(f, "lang") === "sl" ? "sl" : "en", { path: "/", maxAge: 31536000 });
  done("/admin");
  redirect(s(f, "back") || "/admin");
}

/* ---------- inventory ---------- */
export async function adjustStock(f: FormData) {
  await guard();
  await sql`update products set stock = greatest(0, stock + ${n(f, "delta")}), updated_at = now() where id = ${n(f, "id")}`;
  done("/admin/inventory", "/admin");
}
export async function toggleProduct(f: FormData) {
  await guard();
  const field = s(f, "field");
  if (field === "online") await sql`update products set online = not online where id = ${n(f, "id")} and (online or ${CAN_BE_ONLINE})`;
  if (field === "featured") await sql`update products set featured = not featured where id = ${n(f, "id")}`;
  done("/admin/inventory", "/admin/online");
  back(f, "toggled");
}
/** Go back to the list the button was on (same tab, same item kept in view). */
function back(f: FormData, msg: string) {
  const b = s(f, "back", 300);
  if (b.startsWith("/admin/")) redirect(`${b}${b.includes("?") ? "&" : "?"}${msg}=1#p${n(f, "id")}`);
}
/** What a product needs before it can be on the website: a price, and (books) a page count for the postage. */
const CAN_BE_ONLINE = sql`(price_cents > 0 and (kind = 'merch' or coalesce(pages, 0) > 0))`;
const slugify = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Weight for postage, always estimated from the page count (nobody weighs the books). */
function weightFields(f: FormData) {
  const pages = Math.max(0, n(f, "pages")) || null;
  return pages ? { pages, weight_g: estimateGrams({ pages }), weight_src: "estimate" } : { pages, weight_g: null, weight_src: "" };
}
export async function saveProduct(f: FormData) {
  await guard();
  const id = n(f, "id");
  const title = s(f, "title", 300) || "Brez naslova";
  const author = s(f, "author", 300);
  const slug = slugify(s(f, "slug", 200) || `${author.split(",")[0]} ${title}`) || `izdelek-${Date.now()}`;
  const v = {
    slug, title, author,
    price_cents: euroCents(s(f, "price")) ?? 0,
    lang: s(f, "lang", 5) || "en", kind: s(f, "kind", 20) || "comic", badge: s(f, "badge", 20),
    description_sl: s(f, "description_sl", 5000), description_en: s(f, "description_en", 5000), image_url: s(f, "image_url", 1000),
    stock: Math.max(0, n(f, "stock")), min_stock: Math.max(0, n(f, "min_stock")),
    supplier_id: n(f, "supplier_id") || null, online: f.get("online") === "on", featured: f.get("featured") === "on",
    cost_cents: s(f, "cost") ? euroCents(s(f, "cost"), true) : null, // 0 is a real cost: a gift, our own merch (Marc 16 Dec)
    isbn: s(f, "isbn", 20).replace(/[^0-9Xx]/g, ""),
    format: ["volume", "complete", "boxset", "issue"].includes(s(f, "format")) ? s(f, "format") : "",
    volume: Math.max(0, n(f, "volume")) || null,
    publisher: s(f, "publisher", 200), house: f.get("house") === "on",
    ...weightFields(f),
  };
  // A price we can't read ("12 eur", "1.2.3") is never saved as 0 €: back to the form with a warning.
  if (s(f, "price") && euroCents(s(f, "price")) === null) redirect(`/admin/inventory/${id || "new"}?err=price&back=${encodeURIComponent(s(f, "back", 300))}`);
  // Never on the website at 0 €, and never a book without a page count (postage is worked out from the pages).
  if (!v.price_cents || (v.kind !== "merch" && !v.pages)) v.online = false;
  let saved = id;
  if (id) {
    // Stock: apply only the change typed here, so a copy sold while the form was open isn't counted back.
    const { stock, ...rest } = v;
    const delta = f.has("stock_was") ? stock - Math.max(0, n(f, "stock_was")) : null;
    if (delta === null) await sql`update products set ${sql({ ...rest, stock })}, updated_at = now() where id = ${id}`;
    else await sql`update products set ${sql(rest)}, stock = greatest(0, stock + ${delta}), updated_at = now() where id = ${id}`;
  }
  else [{ id: saved }] = await sql<{ id: number }[]>`insert into products ${sql(v)} returning id`;
  // A cover pasted / found on another site: keep our own copy, so it never breaks if that site changes or blocks us.
  if (/^https?:\/\//.test(v.image_url)) await storeRemoteCover(saved, v.image_url).catch(e => console.error("storeRemoteCover", saved, (e as Error).message));
  done("/admin/inventory");
  redirect(listUrl(f, saved));
}
/** The stock list with the search/filter it was showing before editing, scrolled to the comic. */
function listUrl(f: FormData, id?: number) {
  const raw = s(f, "back", 300);
  if (raw.startsWith("/admin")) return `${raw}${id ? `#p${id}` : ""}`; // opened from another page (Online stock, Money): back there
  const b = new URLSearchParams(raw);
  const q = b.get("q"), show = b.get("show");
  const qs = new URLSearchParams({ ...(q ? { q } : {}), ...(show === "in" || show === "low" ? { show } : {}) }).toString();
  return `/admin/inventory${qs ? `?${qs}` : ""}${id ? `#p${id}` : ""}`;
}
export async function deleteProduct(f: FormData) {
  await guard();
  await sql`delete from products where id = ${n(f, "id")}`;
  done("/admin/inventory");
  redirect(listUrl(f));
}

/* ---------- supply ---------- */
async function cartFor(supplier: number | null) {
  const [c] = supplier
    ? await sql<{ id: number; lines: Line[] }[]>`select id, lines from purchase_orders where status = 'draft' and supplier_id = ${supplier} order by id limit 1`
    : await sql<{ id: number; lines: Line[] }[]>`select id, lines from purchase_orders where status = 'draft' and supplier_id is null order by id limit 1`;
  if (c) return c;
  const [created] = await sql<{ id: number; lines: Line[] }[]>`insert into purchase_orders (supplier_id, status, lines) values (${supplier}, 'draft', '[]') returning id, lines`;
  return created;
}
/** A cart line for a product: when the last Pinceel check found it as another edition, order that one (its ISBN and Pinceel's title). */
async function pinceelLine(p: { id: number; author: string; title: string; isbn: string }) {
  const [row] = await sql<{ value: { items: Record<string, { via?: string; isbn?: string; title?: string }> } }[]>`select value from settings where key = 'pinceel_check'`;
  const h = row?.value?.items?.[String(p.id)];
  const title = p.author ? `${p.author}: ${p.title}` : p.title;
  return h?.via === "title" && h.isbn ? { title: `${title} — Pinceel: ${h.title}`, isbn: h.isbn } : { title, isbn: p.isbn || undefined };
}
/** Puts a sold-out title, a customer request or any free-text title into the supplier's order cart. */
export async function addToCart(f: FormData) {
  await guard();
  const qty = Math.max(1, Math.min(99, n(f, "qty") || 1));
  let supplier = n(f, "supplier_id") || null;
  let line: Line | null = null;
  if (n(f, "product_id")) {
    const [p] = await sql<{ id: number; author: string; title: string; isbn: string; supplier_id: number | null }[]>`select id, author, title, isbn, supplier_id from products where id = ${n(f, "product_id")}`;
    if (p) { line = { product_id: p.id, ...await pinceelLine(p), qty }; supplier ??= p.supplier_id; }
  } else if (n(f, "request_id")) {
    const [r] = await sql<{ id: number; what: string; supplier_id: number | null }[]>`select id, what, supplier_id from requests where id = ${n(f, "request_id")}`;
    if (r) { line = { request_id: r.id, title: r.what, qty }; supplier ??= r.supplier_id; }
  } else if (s(f, "title", 300)) line = { title: s(f, "title", 300), qty };
  if (!line) return;
  const c = await cartFor(supplier);
  const same = c.lines.find(l => (line.product_id && l.product_id === line.product_id) || (line.request_id && l.request_id === line.request_id));
  if (same) same.qty += qty; else c.lines.push(line);
  await sql`update purchase_orders set lines = ${sql.json(c.lines)} where id = ${c.id}`;
  done("/admin/supply");
}
/** Ask Pinceel which of our missing titles they have on the shelf right now (Marc, 16 Dec 2026: we only order what they have in stock).
 *  By ISBN, and by title and author when the ISBN isn't there or is another book there (Marc, 17 Dec 2026). */
export async function checkPinceel() {
  await guard();
  const { runPinceelCheck } = await import("@/lib/pinceel-check");
  await runPinceelCheck();
  done("/admin/supply");
}

/* ---------- Pinceel search box (Restock, Marc 17 Dec 2026) ---------- */
const en = (isbn: string) => /^(978[01]|9798)/.test(isbn);
export type PinceelResult = { title: string; author: string; isbn: string; state: string; price_cents: number; ours: number | null; listed: boolean; inCart: boolean };
/** Search pinceel.be (books only: real 978/979 ISBNs), with what we have of each and whether it's already in Missing / Last copy. */
export async function searchPinceel(q: string): Promise<PinceelResult[] | null> {
  await guard();
  q = String(q || "").trim().slice(0, 120);
  if (q.length < 2) return [];
  const { pinceelSearch, stateOf } = await import("@/lib/pinceel");
  const res = await pinceelSearch(q);
  if (!res) return null;
  const seen = new Set<string>();
  const books = res.filter(e => /^97[89]\d{10}$/.test(e.isbn) && !seen.has(e.isbn) && seen.add(e.isbn))
    // English editions first (we sell those; Pinceel is Belgian and lists Dutch and French first), then what's in stock.
    .sort((x, y) => (Number(en(y.isbn)) - Number(en(x.isbn))) || (Number(stateOf(y.label) === "stock") - Number(stateOf(x.label) === "stock"))).slice(0, 30);
  if (!books.length) return [];
  const isbns = books.map(b => b.isbn);
  const [ours, carts] = await Promise.all([
    sql<{ isbn: string; stock: number; min_stock: number }[]>`select isbn, stock, min_stock from products where isbn in ${sql(isbns)}`,
    sql<{ lines: Line[] }[]>`select lines from purchase_orders where status = 'draft'`,
  ]);
  const inCart = new Set(carts.flatMap(c => c.lines.map(l => l.isbn || "")));
  return books.map(b => {
    const o = ours.find(x => x.isbn === b.isbn);
    return { title: b.title, author: b.author, isbn: b.isbn, state: stateOf(b.label), price_cents: b.price_cents, ours: o?.stock ?? null,
      // Already followed by the Restock check (Missing or Last copy).
      listed: !!o && (o.stock < o.min_stock || (o.stock === 1 && o.min_stock >= 1)), inCart: inCart.has(b.isbn) };
  });
}
/** A search result into the Pinceel cart (as our product when we carry that ISBN, so receiving it adds stock). */
export async function addPinceelResult(r: { isbn: string; title: string; author: string }) {
  await guard();
  if (!/^\d{13}$/.test(r.isbn)) return;
  const [pin] = await sql<{ id: number }[]>`select id from suppliers where name ilike 'pinceel%' order by id limit 1`;
  const [p] = await sql<{ id: number }[]>`select id from products where isbn = ${r.isbn} limit 1`;
  const c = await cartFor(pin?.id ?? null);
  if (!c.lines.some(l => l.isbn === r.isbn || (p && l.product_id === p.id)))
    c.lines.push({ ...(p ? { product_id: p.id } : {}), title: (r.author ? `${r.author}: ` : "") + r.title.slice(0, 250), isbn: r.isbn, qty: 1 });
  await sql`update purchase_orders set lines = ${sql.json(c.lines)} where id = ${c.id}`;
  done("/admin/supply");
}
/**
 * A search result into Missing (Marc, 17 Dec 2026): from then on the Restock check, and the weekly email, follow it.
 * We carry that ISBN: it just needs at least 1 on the shelf. New to us: a hidden product with 0 in stock, Pinceel as
 * supplier, price to confirm (Pinceel's price rounded up) and the usual cost estimate (65 % of Pinceel's price: 7 invoices, transport included, Marc 22 Dec 2026).
 */
export async function addPinceelToMissing(r: { isbn: string; title: string; author: string; price_cents: number; state: string }) {
  await guard();
  if (!/^\d{13}$/.test(r.isbn)) return;
  const [pin] = await sql<{ id: number }[]>`select id from suppliers where name ilike 'pinceel%' order by id limit 1`;
  const [p] = await sql<{ id: number }[]>`select id from products where isbn = ${r.isbn} order by stock desc limit 1`;
  let id = p?.id;
  if (id) await sql`update products set min_stock = greatest(min_stock, 1), updated_at = now() where id = ${id}`;
  else {
    const c = cleanInvoiceTitle(r.title);
    const title = titleCase(c.title || r.title).slice(0, 250);
    const author = r.author.split(" - ").map(a => a.trim()).filter(a => a && a !== "()" && !/^various$/i.test(a)).join(", ").slice(0, 200);
    const price = r.price_cents > 0 ? Math.ceil(r.price_cents / 100) * 100 : 0;
    const base = slugify(`${author.split(",")[0]} ${title}`) || `knjiga-${r.isbn}`;
    const [{ taken }] = await sql<{ taken: boolean }[]>`select exists(select 1 from products where slug = ${base}) as taken`;
    [{ id }] = await sql<{ id: number }[]>`insert into products (slug, title, author, price_cents, price_tbc, cost_est_cents, isbn, stock, min_stock, online, supplier_id, lang, kind, format, volume)
      values (${taken ? `${base}-${r.isbn.slice(-4)}` : base}, ${title}, ${author}, ${price}, true, ${r.price_cents > 0 ? Math.round(r.price_cents * 0.65) : null},
              ${r.isbn}, 0, 1, false, ${pin?.id ?? null}, 'en', 'comic', ${c.format}, ${c.volume}) returning id`;
  }
  // Show Pinceel's answer on the Restock page right away, without a new check.
  const { pinceelFind } = await import("@/lib/pinceel");
  const [row] = await sql<{ value: { at?: string; items?: Record<string, unknown> } }[]>`select value from settings where key = 'pinceel_check'`;
  const [me] = await sql<{ title: string; author: string }[]>`select title, author from products where id = ${id!}`;
  const h = await pinceelFind({ isbn: r.isbn, title: me?.title || r.title, author: me?.author || r.author });
  const { checkItem } = await import("@/lib/pinceel-check");
  const value = { at: row?.value?.at || new Date().toISOString(), items: { ...(row?.value?.items || {}), [id!]: checkItem(h) } };
  await sql`insert into settings values ('pinceel_check', ${sql.json(value)}) on conflict (key) do update set value = excluded.value`;
  done("/admin/supply", "/admin/inventory");
}
/** Put every missing title that Pinceel has in stock (last check) into the Pinceel cart, one copy each. */
export async function addPinceelInStock() {
  await guard();
  const [row] = await sql<{ value: { items: Record<string, { state: string }> } }[]>`select value from settings where key = 'pinceel_check'`;
  const ids = Object.entries(row?.value?.items || {}).filter(([, v]) => v.state === "stock").map(([k]) => Number(k));
  if (!ids.length) return;
  const [pin] = await sql<{ id: number }[]>`select id from suppliers where name ilike 'pinceel%' order by id limit 1`;
  const ps = await sql<{ id: number; author: string; title: string; isbn: string }[]>`select id, author, title, isbn from products p where id in ${sql(ids)} and stock < min_stock and on_order = 0
    and not exists (select 1 from boxes b, jsonb_array_elements(b.lines) l where b.status = 'coming' and l->>'isbn' = p.isbn)`;
  const c = await cartFor(pin?.id ?? null);
  for (const p of ps) if (!c.lines.some(l => l.product_id === p.id)) c.lines.push({ product_id: p.id, ...await pinceelLine(p), qty: 1 });
  await sql`update purchase_orders set lines = ${sql.json(c.lines)} where id = ${c.id}`;
  done("/admin/supply");
}
/** A cart line added with our ISBN when Pinceel has the book under another one: switch it to Pinceel's edition (Marc, 17 Dec 2026). */
export async function switchToPinceelEdition(id: number, i: number) {
  await guard();
  const [c] = await sql<{ lines: Line[] }[]>`select lines from purchase_orders where id = ${id} and status = 'draft'`;
  const l = c?.lines[i];
  if (!l?.product_id) return;
  const [p] = await sql<{ id: number; author: string; title: string; isbn: string }[]>`select id, author, title, isbn from products where id = ${l.product_id}`;
  if (!p) return;
  c.lines[i] = { ...l, ...await pinceelLine(p) };
  await sql`update purchase_orders set lines = ${sql.json(c.lines)} where id = ${id}`;
  done("/admin/supply");
}
/** The ✕ on a cart line. Its own action (Marc, 17 Dec 2026: the ✕ did nothing): in a form that also has the
 *  "Order this edition" button, React encodes the fields differently and the pressed button's name/value got lost. */
export async function removeCartLine(id: number, i: number) {
  await guard();
  const [c] = await sql<{ lines: Line[] }[]>`select lines from purchase_orders where id = ${id} and status = 'draft'`;
  if (!c || !c.lines[i]) return;
  const lines = c.lines.filter((_, k) => k !== i);
  if (lines.length === 0) await sql`delete from purchase_orders where id = ${id}`;
  else await sql`update purchase_orders set lines = ${sql.json(lines)} where id = ${id}`;
  done("/admin/supply");
}
export async function updateCart(f: FormData) {
  await guard();
  const id = n(f, "id");
  const [c] = await sql<{ lines: Line[] }[]>`select lines from purchase_orders where id = ${id} and status = 'draft'`;
  if (!c) return;
  const drop = f.has("remove") ? n(f, "remove") : -1;
  const lines = c.lines
    .map((l, i) => ({ ...l, qty: f.has(`q_${i}`) ? Math.max(0, Math.min(99, n(f, `q_${i}`))) : l.qty, i }))
    .filter(l => l.qty > 0 && l.i !== drop)
    .map(({ i: _i, ...l }) => l);
  if (lines.length === 0) await sql`delete from purchase_orders where id = ${id}`;
  else await sql`update purchase_orders set lines = ${sql.json(lines)} where id = ${id}`;
  done("/admin/supply");
}
async function placeOrder(id: number, lines: Line[]) {
  await sql`update purchase_orders set status = 'ordered', sent_at = now() where id = ${id}`;
  for (const l of lines) {
    if (l.product_id) await sql`update products set on_order = on_order + ${l.qty} where id = ${l.product_id}`;
    if (l.request_id) await sql`update requests set status = 'ordered' where id = ${l.request_id}`;
  }
  done("/admin/supply", "/admin", "/admin/inventory");
}
/** Emails the order to the supplier from the shop's Zoho mailbox. Only after the confirm box is ticked. */
export async function sendOrder(f: FormData) {
  await guard();
  const id = n(f, "id");
  const [po] = await sql<{ lines: Line[]; email: string | null }[]>`
    select po.lines, s.email from purchase_orders po left join suppliers s on s.id = po.supplier_id where po.id = ${id} and po.status = 'draft'`;
  if (!po) redirect("/admin/supply");
  if (f.get("confirm") !== "yes") redirect(`/admin/supply?err=confirm#po${id}`);
  if (!po.email) redirect(`/admin/supply?err=noemail#po${id}`);
  let failed = false;
  try { await sendMail(po.email, s(f, "subject", 200), s(f, "body", 20000)); }
  catch (e) { console.error("sendOrder", e); failed = true; }
  if (failed) redirect(`/admin/supply?err=send#po${id}`);
  await placeOrder(id, po.lines);
  redirect(`/admin/supply?sent=${id}`);
}
/** For orders sent some other way (phone, own email app). */
export async function markSent(f: FormData) {
  await guard();
  const [po] = await sql<{ id: number; lines: Line[] }[]>`select id, lines from purchase_orders where id = ${n(f, "id")} and status = 'draft'`;
  if (po) await placeOrder(po.id, po.lines);
}
/** The delivery arrived: adds what came (per line) to the shelf. */
export async function receivePO(f: FormData) {
  await guard();
  const id = n(f, "id");
  // Claim it first, so a double click can't add the delivery twice.
  const [po] = await sql<{ lines: Line[] }[]>`update purchase_orders set status = 'received', received_at = now() where id = ${id} and status = 'ordered' returning lines`;
  if (!po) return;
  const lines = po.lines.map((l, i) => ({ ...l, got: f.has(`r_${i}`) ? Math.max(0, Math.min(999, n(f, `r_${i}`))) : l.qty }));
  for (const l of lines) {
    if (l.product_id) await sql`update products set stock = stock + ${l.got}, on_order = greatest(0, on_order - ${l.qty}), updated_at = now() where id = ${l.product_id}`;
    if (l.request_id && l.got > 0) await sql`update requests set status = 'arrived' where id = ${l.request_id}`;
  }
  await sql`update purchase_orders set status = 'received', received_at = now(), lines = ${sql.json(lines)} where id = ${id}`;
  // The invoice becomes an expense, unless the comics are on consignment (paid only when sold).
  const inv = euroCents(s(f, "invoice"));
  if (inv && f.get("consign") !== "on") {
    const [po2] = await sql<{ supplier_id: number | null; expense_id: number | null }[]>`select supplier_id, expense_id from purchase_orders where id = ${id}`;
    if (po2 && !po2.expense_id) {
      const who = (await verifySession((await cookies()).get(COOKIE)?.value)) || "";
      const [e] = await sql<{ id: number }[]>`insert into expenses (category, note, amount_cents, paid_by, supplier_id, who)
        values ('stock', ${`#${id}`}, ${inv}, ${s(f, "paid_by") === "cash" ? "cash" : "bank"}, ${po2.supplier_id}, ${who}) returning id`;
      await sql`update purchase_orders set expense_id = ${e.id} where id = ${id}`;
    }
  }
  done("/admin/supply", "/admin", "/admin/inventory", "/admin/expenses");
}
export async function addRequest(f: FormData) {
  await guard();
  const what = s(f, "what", 300);
  if (what) await sql`insert into requests (what, contact, source, supplier_id) values (${what}, ${s(f, "contact", 200)}, 'shop', ${n(f, "supplier_id") || null})`;
  done("/admin/supply", "/admin");
}
export async function updateRequest(f: FormData) {
  await guard();
  const status = s(f, "status", 20);
  if (["open", "ordered", "arrived", "closed"].includes(status)) await sql`update requests set status = ${status} where id = ${n(f, "id")}`;
  if (f.has("supplier_id")) await sql`update requests set supplier_id = ${n(f, "supplier_id") || null} where id = ${n(f, "id")}`;
  done("/admin/supply", "/admin", "/admin/orders");
}
export async function saveSupplier(f: FormData) {
  await guard();
  const v = { name: s(f, "name", 200) || "?", email: s(f, "email", 200), phone: s(f, "phone", 100), notes: s(f, "notes", 2000), discount_pct: Math.max(0, Math.min(90, Math.round(n(f, "discount_pct") || 0))) };
  const id = n(f, "id");
  if (id) await sql`update suppliers set ${sql(v)} where id = ${id}`;
  else await sql`insert into suppliers ${sql(v)}`;
  done("/admin/supply", "/admin/accounts");
}
export async function saveAccounts(f: FormData) {
  await guard();
  const vat = Math.max(0, Math.min(30, Number(String(f.get("vat") || "5").replace(",", ".")) || 0));
  await sql`insert into settings values ('vat_pct', ${sql.json(vat)}) on conflict (key) do update set value = excluded.value`;
  for (const [k, v] of f.entries()) {
    const m = k.match(/^d_(\d+)$/);
    if (m) await sql`update suppliers set discount_pct = ${Math.max(0, Math.min(90, Math.round(Number(v) || 0)))} where id = ${Number(m[1])}`;
  }
  done("/admin");
}

/* ---------- orders ---------- */
/** A web order to collect at the shop is marked ready: tell the customer by email, in their language (Marc, 18 Dec 2026).
 *  Once per order; posted orders get no "come and collect it" email. Best effort: a mail problem never blocks the click. */
async function mailPickupReady(id: number) {
  const [o] = await sql<{ name: string; email: string; lang: string; payment: string; total_cents: number }[]>`
    select name, email, lang, payment, total_cents from orders
    where id = ${id} and channel = 'web' and shipping <> 'post' and email <> '' and ready_mailed_at is null`;
  if (!o) return;
  const items = await sql<{ title: string; qty: number }[]>`select title, qty from order_items where order_id = ${id} order by id`;
  const list = items.map(i => `- ${i.title} × ${i.qty}`).join("\n");
  const sl = o.lang === "sl";
  const paid = o.payment === "stripe";
  const subject = sl ? `Naročilo #${id} je pripravljeno – Striparna Stripolis` : `Order #${id} is ready – Striparna Stripolis`;
  const body = sl
    ? `Živjo, ${o.name}!\n\nTvoje naročilo #${id} je pripravljeno in te čaka v štacuni:\n${list}\n\n${paid ? "Plačano je že, samo pridi ponj." : `Plačaš ob prevzemu: ${euro(o.total_cents, "sl")}.`}\n\nStriparna Stripolis, Poljanska cesta 11, Ljubljana\nDelovni čas: https://striparnastripolis.com/sl#obisk\n\nSe vidimo!\nStriparna Stripolis`
    : `Hi ${o.name},\n\nyour order #${id} is ready and waiting for you at the shop:\n${list}\n\n${paid ? "It's already paid, just come and pick it up." : `You pay when you pick it up: ${euro(o.total_cents, "en")}.`}\n\nStriparna Stripolis, Poljanska cesta 11, Ljubljana\nOpening hours: https://striparnastripolis.com/en#obisk\n\nSee you soon!\nStriparna Stripolis`;
  const { trySend } = await import("@/lib/mail");
  if (await trySend(o.email, subject, body)) await sql`update orders set ready_mailed_at = now() where id = ${id}`;
}
export async function setOrderStatus(f: FormData) {
  await guard();
  const status = s(f, "status", 20);
  const id = n(f, "id");
  if (!["new", "paid", "ready", "done", "cancelled"].includes(status)) return;
  const [o] = await sql<{ id: number }[]>`update orders set status = ${status} where id = ${id} and status <> ${status} returning id`;
  // A cancelled order puts its copies back on the shelf (once, and only if it had taken them); reopened, takes them again.
  if (o && status === "cancelled") await putBackStock(id);
  else if (o) await takeStock(id);
  if (o && status === "ready") await mailPickupReady(id);
  done("/admin/inventory");
  done("/admin/orders", "/admin");
}

/** Remove a cancelled or never-paid order for good (tests, mistakes). Only on a click in the admin. */
export async function deleteOrder(f: FormData) {
  await guard();
  await putBackStock(n(f, "id")); // a checkout still open holds copies
  await sql`delete from orders where id = ${n(f, "id")} and status in ('cancelled','pending_payment')`;
  done("/admin/orders", "/admin");
}

/** Undo a shop sale (a mistake at the till): put the comics back in stock and delete it. */
export async function undoShopSale(f: FormData) {
  await guard();
  const id = n(f, "id");
  const [o] = await sql<{ id: number }[]>`select id from orders where id = ${id} and channel = 'shop'`;
  if (o) {
    await putBackStock(id); // once only: a sale already undone at the till doesn't add its copies again
    await sql`delete from orders where id = ${id}`;
  }
  done("/admin/orders", "/admin", "/admin/inventory", "/admin/till");
}

/* ---------- marketing ---------- */
export async function addPost(f: FormData) {
  await guard();
  const text = s(f, "text", 1000);
  if (text) await sql`insert into posts (day, channel, text) values (${s(f, "day", 10)}, ${s(f, "channel", 30) || "Instagram"}, ${text})`;
  done("/admin/marketing", "/admin");
}
export async function cyclePost(f: FormData) {
  await guard();
  await sql`update posts set status = case status when 'idea' then 'ready' when 'ready' then 'posted' else 'idea' end where id = ${n(f, "id")}`;
  done("/admin/marketing", "/admin");
}
export async function deletePost(f: FormData) {
  await guard();
  await sql`delete from posts where id = ${n(f, "id")}`;
  done("/admin/marketing");
}
export async function generateIdeas(f: FormData) {
  await guard();
  const lang = s(f, "lang") === "en" ? "en" : "sl";
  const fresh = await sql<{ id: number; author: string; title: string }[]>`
    select id, author, title from products p where badge = 'new' and online and not exists (select 1 from posts where product_id = p.id)`;
  const today = nowInLjubljana().date;
  let i = 1;
  for (const p of fresh) {
    const text = lang === "sl" ? `Novo na polici: ${p.author} – ${p.title}` : `New on the shelf: ${p.author} – ${p.title}`;
    await sql`insert into posts (day, channel, text, product_id) values (${today}::date + ${i}::int, 'Instagram', ${text}, ${p.id})`;
    i += 2;
  }
  done("/admin/marketing", "/admin");
}
export async function saveAnnouncement(f: FormData) {
  await guard();
  await sql`insert into settings values ('announcement', ${sql.json({ sl: s(f, "sl", 300), en: s(f, "en", 300) })})
            on conflict (key) do update set value = excluded.value`;
  done("/admin/marketing");
}

/* ---------- hours ---------- */
export async function saveHours(f: FormData) {
  await guard();
  for (let d = 0; d < 7; d++) {
    await sql`insert into hours (dow, is_open, opens, closes, staff)
      values (${d}, ${f.get(`open${d}`) === "on"}, ${s(f, `opens${d}`, 5) || "10:00"}, ${s(f, `closes${d}`, 5) || "18:00"}, ${s(f, `staff${d}`, 50)})
      on conflict (dow) do update set is_open = excluded.is_open, opens = excluded.opens, closes = excluded.closes, staff = excluded.staff`;
  }
  done("/admin/hours", "/admin");
}
export async function addClosure(f: FormData) {
  await guard();
  const day = s(f, "day", 10) || nowInLjubljana().date;
  await sql`insert into closures (day, note) values (${day}, ${s(f, "note", 200)}) on conflict (day) do update set note = excluded.note`;
  done("/admin/hours", "/admin");
}
export async function removeClosure(f: FormData) {
  await guard();
  await sql`delete from closures where day = ${s(f, "day", 10)}`;
  done("/admin/hours", "/admin");
}

/* ---------- tasks ---------- */
export async function addTask(f: FormData) {
  await guard();
  const text = s(f, "text", 500);
  if (text) await sql`insert into tasks (text, area) values (${text}, ${s(f, "area", 50) || "Splošno"})`;
  done("/admin/tasks", "/admin");
}
export async function toggleTask(f: FormData) {
  await guard();
  await sql`update tasks set done = not done where id = ${n(f, "id")}`;
  done("/admin/tasks", "/admin");
}
export async function deleteTask(f: FormData) {
  await guard();
  await sql`delete from tasks where id = ${n(f, "id")}`;
  done("/admin/tasks");
}

/* ---------- till (sales in the shop) ---------- */
export async function sellInShop(f: FormData) {
  await guard();
  const id = n(f, "id");
  const qty = Math.max(1, Math.min(20, n(f, "qty") || 1));
  const pay = s(f, "pay") === "card" ? "card" : "cash";
  const [p] = await sql<{ id: number; author: string; title: string; price_cents: number; stock: number }[]>`select id, author, title, price_cents, stock from products where id = ${id}`;
  let res = "sold";
  if (p) {
    const price = euroCents(s(f, "price")) ?? p.price_cents; // a different price = discount
    const [o] = await sql<{ id: number }[]>`
      insert into orders (name, email, channel, payment, status, total_cents, shipping)
      values ('Štacuna', '', 'shop', ${pay}, 'done', ${price * qty}, 'pickup') returning id`;
    await sql`insert into order_items (order_id, product_id, title, qty, price_cents) values (${o.id}, ${p.id}, ${p.author ? `${p.author}: ${p.title}` : p.title}, ${qty}, ${price})`;
    // The last copy may be held by someone paying online right now: then no sale, and the till says so.
    const { ok } = await takeStock(o.id, true);
    if (!ok) { await sql`delete from orders where id = ${o.id}`; res = "short"; }
  }
  done("/admin/till", "/admin/inventory", "/admin");
  redirect(`/admin/till?${res}=${id}${s(f, "q") ? `&q=${encodeURIComponent(s(f, "q"))}` : ""}`);
}
/** The till basket (Marc, 21 Dec 2026): several comics in one sale, paid in cash or by card. One order, one line per comic. */
export async function sellCart(f: FormData) {
  await guard();
  const pay = s(f, "pay") === "card" ? "card" : "cash";
  let raw: { id: number; qty: number; price: number }[] = [];
  try { raw = JSON.parse(String(f.get("lines") || "[]")); } catch { /* nothing to sell */ }
  const want = raw.map(l => ({ id: Math.floor(Number(l.id)), qty: Math.max(1, Math.min(20, Math.floor(Number(l.qty)) || 1)), price: Math.round(Number(l.price)) }))
    .filter(l => l.id > 0 && l.price > 0 && l.price < 1_000_000);
  if (!want.length) redirect("/admin/till");
  const ps = await sql<{ id: number; author: string; title: string }[]>`select id, author, title from products where id in ${sql(want.map(l => l.id))}`;
  const lines = want.filter(l => ps.some(p => p.id === l.id));
  if (!lines.length) redirect("/admin/till");
  const total = lines.reduce((t, l) => t + l.price * l.qty, 0);
  const [o] = await sql<{ id: number }[]>`
    insert into orders (name, email, channel, payment, status, total_cents, shipping)
    values ('Štacuna', '', 'shop', ${pay}, 'done', ${total}, 'pickup') returning id`;
  for (const l of lines) {
    const p = ps.find(x => x.id === l.id)!;
    await sql`insert into order_items (order_id, product_id, title, qty, price_cents) values (${o.id}, ${p.id}, ${p.author ? `${p.author}: ${p.title}` : p.title}, ${l.qty}, ${l.price})`;
  }
  // A copy may be held by someone paying online right now: then nothing is sold, the basket stays and the till says which one.
  const { ok, short } = await takeStock(o.id, true);
  done("/admin/till", "/admin/inventory", "/admin");
  if (!ok) { await sql`delete from orders where id = ${o.id}`; redirect(`/admin/till?cartshort=${encodeURIComponent(short[0] || "")}`); }
  redirect(`/admin/till?cart=${o.id}`);
}
/** A sale with no title: postcards, second-hand, a ticket… */
export async function sellOther(f: FormData) {
  await guard();
  const amount = euroCents(s(f, "amount"));
  if (!amount) return;
  const pay = s(f, "pay") === "card" ? "card" : "cash";
  const what = s(f, "note", 200) || "Drugo";
  const [o] = await sql<{ id: number }[]>`
    insert into orders (name, email, channel, payment, status, total_cents, shipping, note)
    values ('Štacuna', '', 'shop', ${pay}, 'done', ${amount}, 'pickup', ${what}) returning id`;
  await sql`insert into order_items (order_id, product_id, title, qty, price_cents) values (${o.id}, null, ${what}, 1, ${amount})`;
  done("/admin/till", "/admin");
  redirect(`/admin/till?other=${o.id}`);
}
export async function undoSale(f: FormData) {
  await guard();
  const id = n(f, "id");
  const [o] = await sql<{ id: number }[]>`update orders set status = 'cancelled' where id = ${id} and channel = 'shop' and status = 'done' returning id`;
  if (o) await putBackStock(id);
  done("/admin/till", "/admin/inventory", "/admin");
}

/* ---------- stock count ---------- */
export async function saveCount(f: FormData) {
  await guard();
  for (const [k, v] of f.entries()) {
    const m = k.match(/^s_(\d+)$/);
    if (!m || String(v).trim() === "") continue;
    const val = Math.max(0, Math.floor(Number(v)));
    if (Number.isFinite(val)) await sql`update products set stock = ${val}, updated_at = now() where id = ${Number(m[1])} and stock <> ${val}`;
  }
  await sql`insert into settings values ('last_count', ${sql.json({ at: new Date().toISOString() })}) on conflict (key) do update set value = excluded.value`;
  done("/admin/inventory", "/admin");
  redirect("/admin/inventory/count?saved=1");
}

/* ---------- campaigns ---------- */
export async function addCampaign(f: FormData) {
  await guard();
  const name = s(f, "name", 120);
  if (!name) return;
  const starts = s(f, "starts", 10) || nowInLjubljana().date;
  const [c] = await sql<{ id: number }[]>`insert into campaigns (name, goal, starts, ends) values (${name}, ${s(f, "goal", 500)}, ${starts}, ${s(f, "ends", 10) || null}) returning id`;
  if (f.get("fill") === "on") await fill(c.id, starts, Math.max(1, Math.min(7, n(f, "every") || 1)));
  done("/admin/marketing", "/admin");
}
export async function fillCampaign(f: FormData) {
  await guard();
  const id = n(f, "id");
  const [c] = await sql<{ starts: string }[]>`select greatest(starts, current_date)::text as starts from campaigns where id = ${id}`;
  if (c) await fill(id, c.starts, Math.max(1, Math.min(7, n(f, "every") || 1)));
  done("/admin/marketing", "/admin");
}
/** One post per book that is on the shelf and not yet in this campaign: Izar's line, price, where to get it. */
async function fill(id: number, from: string, every: number) {
  const books = await sql<{ id: number; author: string; title: string; price_cents: number; description_sl: string; stock: number }[]>`
    select id, author, title, price_cents, description_sl, stock from products p
    where online and stock > 0 and not exists (select 1 from posts where campaign_id = ${id} and product_id = p.id)
    order by featured desc, (description_sl <> '') desc, stock desc, id`;
  const [{ last }] = await sql<{ last: string | null }[]>`select max(day)::text as last from posts where campaign_id = ${id}`;
  let day = last && last >= from ? last : null;
  let i = 0;
  for (const b of books) {
    const offset = day ? every * (i + 1) : every * i;
    const quote = b.description_sl ? `»${teaser(b.description_sl, 160)}« – Izar\n\n` : "";
    const left = b.stock === 1 ? "Na polici je le še en izvod." : `Na polici: ${b.stock} izvodov.`;
    const text = `${b.author}: ${b.title}\n\n${quote}${euro(b.price_cents, "sl")} · ${left} Poljanska 11 ali na spletu (povezava v profilu).`;
    await sql`insert into posts (day, channel, text, product_id, campaign_id) values (${day || from}::date + ${offset}::int, ${i % 3 === 2 ? "Facebook" : "Instagram"}, ${text}, ${b.id}, ${id})`;
    i++;
  }
}
export async function deleteCampaign(f: FormData) {
  await guard();
  const id = n(f, "id");
  await sql`delete from posts where campaign_id = ${id} and status = 'idea'`;
  await sql`delete from campaigns where id = ${id}`;
  done("/admin/marketing", "/admin");
}

/* ---------- expenses (money going out) ---------- */
/** "12,50" / "12.50" / "1.200,00" → cents. null when not a valid amount. */
function euroCents(raw: string, allowZero = false): number | null {
  let v = raw.replace(/[\s€]/g, "");
  if (/,\d{1,2}$/.test(v)) v = v.replace(/\./g, "").replace(",", ".");
  else v = v.replace(/,/g, "");
  const c = Math.round(Number(v) * 100);
  if (!Number.isFinite(c) || c < 0 || c > 10_000_000 || (!allowZero && c === 0)) return null;
  return c;
}
export async function addExpense(f: FormData) {
  await guard();
  const amount = euroCents(s(f, "amount"));
  if (!amount) return;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(s(f, "day")) ? s(f, "day") : nowInLjubljana().date;
  const paid = ["cash", "bank", "izar", "marc"].includes(s(f, "paid_by")) ? s(f, "paid_by") : "bank";
  const sup = n(f, "supplier_id") || null;
  const who = (await verifySession((await cookies()).get(COOKIE)?.value)) || "";
  await sql`insert into expenses (day, category, note, amount_cents, paid_by, supplier_id, who)
            values (${day}, ${s(f, "category", 30) || "other"}, ${s(f, "note", 300)}, ${amount}, ${paid}, ${sup}, ${who})`;
  done("/admin", "/admin/expenses");
}
export async function addIncome(f: FormData) {
  await guard();
  const amount = euroCents(s(f, "amount"));
  if (!amount) return;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(s(f, "day")) ? s(f, "day") : nowInLjubljana().date;
  const who = (await verifySession((await cookies()).get(COOKIE)?.value)) || "";
  await sql`insert into income (day, source, note, amount_cents, paid_to, who)
            values (${day}, ${s(f, "source", 30) || "other"}, ${s(f, "note", 300)}, ${amount}, ${s(f, "paid_to") === "cash" ? "cash" : "bank"}, ${who})`;
  done("/admin", "/admin/expenses");
}
export async function deleteIncome(f: FormData) {
  await guard();
  await sql`delete from income where id = ${n(f, "id")}`;
  done("/admin", "/admin/expenses");
}
/** Counted cash in the till, or the bank balance read from the bank app. */
export async function saveBalance(f: FormData) {
  await guard();
  const amount = euroCents(s(f, "amount"), true);
  if (amount === null) return;
  const who = (await verifySession((await cookies()).get(COOKIE)?.value)) || "";
  await sql`insert into balances (day, kind, amount_cents, who) values (${nowInLjubljana().date}, ${s(f, "kind") === "bank" ? "bank" : "cash"}, ${amount}, ${who})`;
  done("/admin", "/admin/till");
  if (s(f, "back")) redirect(s(f, "back"));
}
export async function deleteExpense(f: FormData) {
  await guard();
  await sql`delete from expenses where id = ${n(f, "id")}`;
  done("/admin", "/admin/expenses");
}

/* ---------- boxes (supplier invoices) ---------- */
const SMALL = new Set(["of", "the", "and", "a", "an", "in", "on", "to", "for", "at", "by", "de", "van", "hc", "tp"]);
const titleCase = (x: string) => x === x.toUpperCase()
  ? x.toLowerCase().split(" ").map((w, i) => (w === "hc" || w === "tp") ? w.toUpperCase() : (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ")
  : x;

export async function uploadInvoice(f: FormData) {
  await guard();
  const file = f.get("pdf");
  if (!(file instanceof File) || file.size === 0) redirect("/admin/boxes?err=nofile");
  const { pdfText, parsePinceel, withUnitCost } = await import("@/lib/invoice");
  let inv = null;
  try {
    const text = await pdfText(new Uint8Array(await (file as File).arrayBuffer()));
    inv = parsePinceel(text); // exact reader, no AI. Another supplier (Gardners…) gets its own exact reader when its first invoice arrives.
  } catch { /* unreadable PDF */ }
  if (!inv) redirect("/admin/boxes?err=unread");
  const [dup] = inv.doc_no ? await sql<{ id: number }[]>`select id from boxes where supplier = ${inv.supplier} and doc_no = ${inv.doc_no}` : [];
  if (dup) redirect(`/admin/boxes?err=dup&id=${dup.id}`);
  // Which of our comics is each line? ISBN first, then title (same volume number). Unmatched lines become new titles.
  const { bestMatch } = await import("@/lib/match");
  const catalogue = await sql<{ id: number; title: string; author: string; isbn: string }[]>`select id, title, author, isbn from products where kind not in ('merch', 'drink')`;
  const lines: (ReturnType<typeof withUnitCost>[number] & { match_id?: number; match_how?: string })[] =
    withUnitCost(inv.lines, inv.transport_cents).map(l => ({ ...l, title: titleCase(l.title) }));
  for (const l of lines) {
    const byIsbn = l.isbn ? catalogue.find(p => p.isbn === l.isbn) : undefined;
    const m = byIsbn ? { p: byIsbn } : bestMatch(l.title, catalogue);
    if (m) { l.match_id = m.p.id; l.match_how = byIsbn ? "isbn" : "title"; }
  }
  const who = (await verifySession((await cookies()).get(COOKIE)?.value)) || "";
  const [b] = await sql<{ id: number }[]>`insert into boxes (supplier, doc_no, invoice_date, due_date, total_cents, transport_cents, lines, who)
    values (${inv.supplier}, ${inv.doc_no}, ${inv.date}, ${inv.due}, ${inv.total_cents}, ${inv.transport_cents}, ${sql.json(lines)}, ${who}) returning id`;
  done("/admin/boxes", "/admin");
  redirect(`/admin/boxes?new=${b.id}${inv.warnings.length ? `&warn=${encodeURIComponent(inv.warnings.join("; "))}` : ""}`);
}

type BoxLine = { isbn: string; title: string; qty: number; sp_cents: number; unit_cost: number; got?: number; product_id?: number };

/** The box is here: every ticked line goes into the shop's stock (hidden from the website if the title is new). */
export async function arriveBox(f: FormData) {
  await guard();
  const id = n(f, "id");
  const created: number[] = [];
  // One transaction with the box locked: a second click waits, then finds the box already arrived and does nothing.
  const arrived = await sql.begin(async sql => {
  const [b] = await sql<{ lines: BoxLine[]; supplier: string }[]>`select lines, supplier from boxes where id = ${id} and status = 'coming' for update`;
  if (!b) return false;
  const [sup] = await sql<{ id: number }[]>`select id from suppliers where name ilike ${b.supplier + "%"} limit 1`;
  const out: BoxLine[] = [];
  for (const [i, l] of b.lines.entries()) {
    const got = f.get(`ok_${i}`) === "on" ? Math.max(0, Math.min(l.qty * 2, n(f, `q_${i}`) || l.qty)) : 0;
    let pid: number | undefined;
    if (got > 0) {
      const chosen = n(f, `m_${i}`); // an existing title picked by hand, 0 = new
      const [p] = chosen ? await sql<{ id: number }[]>`select id from products where id = ${chosen}`
        : l.isbn ? await sql<{ id: number }[]>`select id from products where isbn = ${l.isbn} order by stock desc limit 1` : [];
      if (p) {
        pid = p.id;
        // Our selling price stays ours. Only a price still "to confirm" can change, and only as chosen on the box page:
        // "invoice" = take the invoice's price, "ours" = keep ours (both confirm it). An equal price is confirmed too.
        const pick = s(f, `p_${i}`);
        await sql`update products set stock = stock + ${got}, cost_cents = ${l.unit_cost},
                  price_cents = case when price_tbc and ${pick} = 'invoice' then ${l.sp_cents} else price_cents end,
                  price_tbc = case when price_tbc and (${pick} in ('invoice', 'ours') or price_cents = ${l.sp_cents}) then false else price_tbc end,
                  isbn = case when coalesce(isbn, '') = '' then ${l.isbn} else isbn end,
                  supplier_id = coalesce(supplier_id, ${sup?.id ?? null}), on_order = greatest(0, on_order - ${got}), updated_at = now() where id = ${p.id}`;
      } else {
        // New title: the invoice's title without trade labels (HC, TP…), and the format / volume it states.
        const c = cleanInvoiceTitle(l.title);
        const base = slugify(c.title) || `knjiga-${l.isbn}`;
        const [{ taken }] = await sql<{ taken: boolean }[]>`select exists(select 1 from products where slug = ${base}) as taken`;
        const [np] = await sql<{ id: number }[]>`insert into products (slug, title, price_cents, cost_cents, isbn, stock, online, supplier_id, lang, kind, format, volume, cover_search)
          values (${taken ? `${base}-${l.isbn.slice(-4) || Date.now() % 10000}` : base}, ${c.title}, ${l.sp_cents}, ${l.unit_cost}, ${l.isbn}, ${got}, false, ${sup?.id ?? null}, 'en', 'comic', ${c.format}, ${c.volume}, 'pending') returning id`;
        pid = np.id;
        created.push(np.id);
      }
    }
    out.push({ ...l, got, product_id: pid });
  }
  await sql`update boxes set status = 'arrived', arrived_at = now(), lines = ${sql.json(out)} where id = ${id}`;
  return true;
  });
  if (!arrived) return;
  // New titles are marked 'pending': the box page then fills them in one by one, in view (cover, pages, descriptions, author).
  done("/admin/boxes", "/admin", "/admin/inventory", "/admin/till");
  redirect(`/admin/boxes?arrived=${id}`);
}
/** Find the cover and keep our own copy (served from /img/p/<id>), so it never depends on someone else's server. */
async function storeRemoteCover(id: number, url: string) {
  const { fetchImage } = await import("@/lib/invoice");
  const img = await fetchImage(url);
  if (!img) return;
  let { buf, mime } = img;
  try {
    const sharp = (await import("sharp")).default;
    buf = await sharp(buf).resize({ width: 800, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer(); mime = "image/jpeg";
  } catch { /* keep the original */ }
  await sql`insert into product_images (product_id, mime, data) values (${id}, ${mime}, ${buf})
            on conflict (product_id) do update set mime = excluded.mime, data = excluded.data, updated_at = now()`;
  await sql`update products set image_url = ${`/img/p/${id}?v=${Date.now()}`}, cover_search = '' where id = ${id}`;
}
async function coverFor(p: { id: number; isbn: string; title: string; author: string }): Promise<string | null> {
  const { findCoverImage } = await import("@/lib/invoice");
  // Book databases (Open Library, Google Books). Not found → take a photo.
  const img = await findCoverImage(p).catch(() => null);
  if (!img) return null;
  let { buf, mime } = img;
  try {
    const sharp = (await import("sharp")).default;
    buf = await sharp(buf).resize({ width: 800, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer(); mime = "image/jpeg";
  } catch { /* keep the original */ }
  await sql`insert into product_images (product_id, mime, data) values (${p.id}, ${mime}, ${buf})
            on conflict (product_id) do update set mime = excluded.mime, data = excluded.data, updated_at = now()`;
  return `/img/p/${p.id}?v=${Date.now()}`;
}
export async function payBox(f: FormData) {
  await guard();
  await sql`update boxes set paid_at = case when paid_at is null then now() else null end where id = ${n(f, "id")}`;
  done("/admin/boxes", "/admin");
}
export async function deleteBox(f: FormData) {
  await guard();
  await sql`delete from boxes where id = ${n(f, "id")} and status = 'coming'`;
  done("/admin/boxes", "/admin");
}
export async function saveFixed(f: FormData) {
  await guard();
  const fixed = euroCents(s(f, "fixed"), true);
  if (fixed !== null) await sql`insert into settings values ('fixed_monthly', ${sql.json(fixed)}) on conflict (key) do update set value = excluded.value`;
  const vat = Math.max(0, Math.min(30, Number(s(f, "vat").replace(",", ".")) || 0));
  await sql`insert into settings values ('vat_pct', ${sql.json(vat)}) on conflict (key) do update set value = excluded.value`;
  done("/admin");
}
// One action per button: the clicked button's name/value is not always sent with the form.
export async function sellCash(f: FormData) { f.set("pay", "cash"); return sellInShop(f); }
export async function sellCard(f: FormData) { f.set("pay", "card"); return sellInShop(f); }

/** "Not the same comic": hide this pair from the possible-duplicates warning for good. */
export async function dismissDup(f: FormData) {
  await guard();
  const a = n(f, "keep"), b = n(f, "drop");
  if (!a || !b || a === b) return;
  const pair = `${Math.min(a, b)}-${Math.max(a, b)}`;
  await sql`insert into settings (key, value) values ('dup_dismissed', ${sql.json([pair])})
            on conflict (key) do update set value = case when settings.value ? ${pair} then settings.value else settings.value || ${sql.json([pair])} end`;
  done("/admin/inventory");
}
/** Two entries for the same comic: keep one, add the other's stock, move its sales, delete it. */
export async function mergeProducts(f: FormData) {
  await guard();
  const keep = n(f, "keep"), drop = n(f, "drop");
  if (!keep || !drop || keep === drop) return;
  await sql.begin(async sql => {
  const [d] = await sql<{ stock: number; isbn: string; cost_cents: number | null; price_cents: number; price_tbc: boolean; image_url: string; description_sl: string; description_en: string; supplier_id: number | null; publisher: string | null; pages: number | null; house: boolean | null; format: string | null; volume: number | null; weight_g: number | null; weight_src: string | null }[]>`select * from products where id = ${drop} for update`;
  if (!d) return; // already merged (double click)
  const [k] = await sql<{ image_url: string; has_img: boolean }[]>`select image_url, exists(select 1 from product_images where product_id = ${keep}) as has_img from products where id = ${keep} for update`;
  if (!k) return;
  // The dropped title's own cover (/img/p/<drop>) is deleted with it, so move it to the kept title first.
  const dropOwn = d.image_url.startsWith(`/img/p/${drop}`);
  const keepOwn = k.image_url.startsWith(`/img/p/${keep}`) && k.has_img;
  let image = k.image_url;
  if (!keepOwn && (k.image_url === "" || k.image_url.startsWith(`/img/p/${keep}`) || dropOwn)) {
    if (dropOwn) {
      const moved = await sql`update product_images set product_id = ${keep}, updated_at = now() where product_id = ${drop} and not exists (select 1 from product_images where product_id = ${keep})`;
      image = moved.count ? `/img/p/${keep}?v=${Date.now()}` : image;
    } else if (k.image_url === "") image = d.image_url;
  }
  await sql`update products set stock = stock + ${d.stock},
      isbn = case when isbn = '' then ${d.isbn} else isbn end,
      cost_cents = coalesce(${d.cost_cents}, cost_cents),
      price_cents = case when price_tbc and not ${d.price_tbc} then ${d.price_cents} else price_cents end,
      price_tbc = price_tbc and ${d.price_tbc},
      image_url = ${image},
      description_sl = case when description_sl = '' then ${d.description_sl} else description_sl end,
      description_en = case when description_en = '' then ${d.description_en} else description_en end,
      publisher = case when coalesce(publisher, '') = '' then ${d.publisher} else publisher end,
      pages = coalesce(pages, ${d.pages}),
      house = coalesce(house, false) or coalesce(${d.house}, false),
      format = case when coalesce(format, '') = '' then ${d.format} else format end,
      volume = coalesce(volume, ${d.volume}),
      weight_src = case when weight_g is null then ${d.weight_src} else weight_src end,
      weight_g = coalesce(weight_g, ${d.weight_g}),
      supplier_id = coalesce(supplier_id, ${d.supplier_id}), updated_at = now()
    where id = ${keep}`;
  await sql`update order_items set product_id = ${keep} where product_id = ${drop}`;
  await sql`delete from products where id = ${drop}`;
  });
  done("/admin/inventory", "/admin/online", "/admin/till", "/admin");
}

/* ---------- online stock ---------- */
export async function uploadPhoto(f: FormData) {
  await guard();
  const id = n(f, "id");
  const raw = s(f, "photo", 12_000_000); // data:image/jpeg;base64,… (resized in the browser)
  const m = raw.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!id || !m) return;
  await sql`insert into product_images (product_id, mime, data) values (${id}, ${m[1]}, ${Buffer.from(m[2], "base64")})
            on conflict (product_id) do update set mime = excluded.mime, data = excluded.data, updated_at = now()`;
  await sql`update products set image_url = ${`/img/p/${id}?v=${Date.now()}`}, updated_at = now() where id = ${id}`;
  done("/admin/online", "/admin/inventory");
  back(f, "photo");
}
export async function findCoverFor(f: FormData) {
  await guard();
  const id = n(f, "id");
  const [p] = await sql<{ isbn: string; title: string; author: string }[]>`select isbn, title, author from products where id = ${id}`;
  const url = p ? await coverFor({ ...p, id }) : null;
  // Remember a failed search, so the button turns into "no cover online, take a photo".
  await sql`update products set image_url = coalesce(${url}, image_url), cover_search = ${url ? "" : "none"}, updated_at = now() where id = ${id}`;
  done("/admin/online");
  back(f, url ? "cover" : "nocover");
}
export async function saveOnline(f: FormData) {
  await guard();
  const id = n(f, "id");
  await sql`update products set author = ${s(f, "author", 300)}, description_sl = ${s(f, "description_sl", 3000)}, description_en = ${s(f, "description_en", 3000)},
            image_url = ${s(f, "image_url", 500)}, updated_at = now() where id = ${id}`;
  done("/admin/online", "/admin/inventory");
  back(f, "saved");
}

/* ---------- online stock, called from the item cards (no page jump) ---------- */
const refreshOnline = () => done("/admin/online", "/admin/inventory");
export async function onlineToggle(id: number) {
  await guard();
  // Never on the website at 0 € (a price that wasn't filled in or couldn't be read)
  await sql`update products set online = not online, reviewed = case when not online then true else reviewed end, updated_at = now() where id = ${id} and (online or ${CAN_BE_ONLINE})`;
  refreshOnline();
}
/** Approve a new title; with publish, it also goes on the website (never at 0 €). */
export async function onlineApprove(id: number, ok: boolean, publish = false) {
  await guard();
  await sql`update products set reviewed = ${ok}, online = case when ${publish} and ${CAN_BE_ONLINE} then true else online end, updated_at = now() where id = ${id}`;
  refreshOnline();
}
type Prod = { id: number; isbn: string; title: string; author: string; lang: string; format: string; volume: number | null; description_en: string; description_sl?: string; image_url: string; pages: number | null; kind: string };
const getProd = async (id: number) => (await sql<Prod[]>`select id, coalesce(isbn, '') as isbn, title, author, lang, coalesce(format, '') as format, volume, description_en, description_sl, image_url, pages, kind from products where id = ${id}`)[0];
/** Same lookup as "+ Add title" (catalogues, then the web with sources), for a product already in stock. */
// The product already has its price, so no paid price search here.
// noDesc: the comic already has both descriptions, so don't pay for writing new ones.
const lookupProd = (p: Prod, noDesc = false) => lookupBook({ title: p.title, author: p.author, isbn: p.isbn, lang: p.lang === "sl" ? "sl" : "en", format: p.format, volume: p.volume ? String(p.volume) : "", noPrice: true, noDesc });
/** Keep our own copy of a cover found at a URL; returns our /img/p/<id> address. */
async function storeCover(id: number, url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": "StripolisShop/1.0 (comic shop)" }, redirect: "follow", signal: AbortSignal.timeout(15_000) });
    let mime = (r.headers.get("content-type") || "").split(";")[0];
    let buf = Buffer.from(await r.arrayBuffer());
    if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(mime) || buf.length < 3000) return null;
    try { const sharp = (await import("sharp")).default; buf = await sharp(buf).resize({ width: 800, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer(); mime = "image/jpeg"; } catch { /* keep */ }
    await sql`insert into product_images (product_id, mime, data) values (${id}, ${mime}, ${buf})
              on conflict (product_id) do update set mime = excluded.mime, data = excluded.data, updated_at = now()`;
    return `/img/p/${id}?v=${Date.now()}`;
  } catch { return null; }
}
export async function onlineSave(id: number, v: { author: string; description_sl: string; description_en: string; image_url: string; pages?: number }) {
  await guard();
  const pages = v.pages && v.pages > 0 && v.pages < 5000 ? Math.round(v.pages) : null;
  await sql`update products set author = ${v.author.slice(0, 300)}, description_sl = ${v.description_sl.slice(0, 3000)}, description_en = ${v.description_en.slice(0, 3000)},
            image_url = ${v.image_url.slice(0, 500)}, updated_at = now() where id = ${id}`;
  if (pages) await sql`update products set pages = ${pages}, weight_g = ${estimateGrams({ pages })}, weight_src = 'estimate' where id = ${id}`;
  refreshOnline();
}
export async function onlinePhoto(id: number, dataUrl: string) {
  await guard();
  const m = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return;
  await sql`insert into product_images (product_id, mime, data) values (${id}, ${m[1]}, ${Buffer.from(m[2], "base64")})
            on conflict (product_id) do update set mime = excluded.mime, data = excluded.data, updated_at = now()`;
  await sql`update products set image_url = ${`/img/p/${id}?v=${Date.now()}`}, updated_at = now() where id = ${id}`;
  refreshOnline();
}
/** "✨ Fill in what's missing" on one comic (Online stock card, and each new title after a box arrives): same lookup as "+ Add title".
 *  Says what it filled and what no reliable source has. */
export async function onlineFill(id: number): Promise<{ filled: string[]; missing: string[] }> {
  await guard();
  const p = await getProd(id);
  const out = p ? await enrichOne(p) : { filled: [], missing: [] };
  refreshOnline();
  return out;
}
/** Fill only the empty fields of one product (cover, both descriptions, page count, ISBN, author) from sources; never overwrites,
 *  never guesses: a value no reliable source gives stays empty (and the card says so). */
async function enrichOne(p: Prod): Promise<{ filled: string[]; missing: string[] }> {
  const book = p.kind !== "merch";
  // A description in the comic's own language is enough (English comics: the English text; Marc, 18 Dec 2026).
  const needCover = !p.image_url, needDesc = p.lang === "sl" ? !p.description_sl : !p.description_en && !p.description_sl, needPages = book && (!p.pages || p.pages < 24), needIsbn = book && !p.isbn, needAuthor = book && !p.author;
  const filled: string[] = [], missing: string[] = [];
  if (!needCover && !needDesc && !needPages && !needIsbn && !needAuthor) {
    await sql`update products set cover_search = '', lookup_at = now() where id = ${p.id}`;
    return { filled, missing };
  }
  const quick = needCover ? await coverFor(p) : null;
  const r = needDesc || needPages || needIsbn || needAuthor || (needCover && !quick) ? await lookupProd(p, !needDesc) : null;
  // Page count from a source (catalogue / web page): needed for the postage weight; without it the comic stays off the website.
  // Pages belong to one edition: take them only if we know which edition this is (our ISBN, or one two sources agree on),
  // or if a web page about exactly this book states them. A catalogue's guess of the edition is not enough (From Hell: 28 vs 576 pages).
  const pagesSure = !!p.isbn || !!r?.isbn_sure || r?.pages_src === "web";
  const pages = needPages && r?.pages && r.pages >= 24 && pagesSure ? r.pages : null;
  const url = quick || (needCover && r?.image_url ? await storeCover(p.id, r.image_url) : null);
  const sl = needDesc && r?.description_sl ? r.description_sl : null, en = needDesc && r?.description_en ? r.description_en : null;
  // ISBN only when we are sure of it (two sources agree), otherwise it stays empty for a person to fill.
  const isbn = needIsbn && r?.isbn && r.isbn_sure && /^97[89]\d{10}$/.test(r.isbn) ? r.isbn : null;
  const author = needAuthor && r?.author ? r.author.slice(0, 300) : null;
  await sql`update products set image_url = coalesce(${url}, image_url),
      cover_search = case when ${!!url} or image_url <> '' then '' else 'none' end,
      pages = case when coalesce(pages, 0) < 24 then coalesce(${pages}, pages) else pages end,
      weight_g = case when coalesce(pages, 0) < 24 and ${pages}::int is not null then ${pages ? estimateGrams({ pages }) : null} else weight_g end,
      weight_src = case when coalesce(pages, 0) < 24 and ${pages}::int is not null then 'estimate' else weight_src end,
      description_sl = case when coalesce(description_sl, '') = '' then coalesce(${sl}, description_sl) else description_sl end,
      description_en = case when coalesce(description_en, '') = '' then coalesce(${en}, description_en) else description_en end,
      isbn = case when coalesce(isbn, '') = '' then coalesce(${isbn}, isbn) else isbn end,
      author = case when coalesce(author, '') = '' then coalesce(${author}, author) else author end,
      lookup_at = now(), updated_at = now() where id = ${p.id}`;
  const note = (need: boolean, got: unknown, k: string) => { if (need) (got ? filled : missing).push(k); };
  note(needCover, url, "cover"); note(needDesc, sl || en, "desc"); note(needPages, pages, "pages"); note(needIsbn, isbn, "isbn"); note(needAuthor, author, "author");
  console.log("enrich", p.id, JSON.stringify({ filled, missing, ai: r?.ai || "" }));
  return { filled, missing };
}
/** Confirm (or correct) the selling price of a comic whose price was "to confirm". */
export async function onlinePrice(id: number, raw: string): Promise<boolean> {
  await guard();
  const c = euroCents(raw);
  if (c === null) return false;
  await sql`update products set price_cents = ${c}, price_tbc = false, updated_at = now() where id = ${id}`;
  refreshOnline();
  return true;
}

/* ---------- "Add title": fill in what's missing from book catalogues ---------- */
export type AiFillResult = { isbn_src?: "check"; isbn_sure?: boolean; pages_src?: "isbn" | "edition" | "catalogue" | "web"; price?: string; price_src?: "invoice" | "list" | "web"; ai?: "" | "nofacts"; title?: string; author?: string; isbn?: string; pages?: number; image_url?: string; description_sl?: string; description_en?: string; error?: string };
export async function aiFill(input: { title: string; author: string; isbn: string; lang: string; format?: string; volume?: string }): Promise<AiFillResult> {
  await guard();
  return lookupBook(input);
}
/** Everything about a book from sources: used by "+ Add title" and by the Online stock / box buttons (same rules everywhere). */
async function lookupBook(input: { title: string; author: string; isbn: string; lang: string; format?: string; volume?: string; noPrice?: boolean; noDesc?: boolean }): Promise<AiFillResult> {
  const { googleBook, olBook, olEdition, olIsbnBook, findCover, uniqAuthors, amazonBook } = await import("@/lib/invoice");
  // RULE: every value comes from a source (our invoices, Open Library, Google Books). No AI, no credits. Nothing is invented:
  // when no source has it, the field stays empty.
  const typed = input.isbn.replace(/[^0-9X]/gi, "");
  if (!input.title.trim() && !typed) return { error: "title-or-isbn" };
  const fmt = input.format || "";
  const vol = Number(input.volume) || 0;
  // 1. Book catalogues: Google Books and Open Library (which edition fits the format) at the same time.
  const [g, ol, oe, oib] = await Promise.all([
    googleBook({ isbn: typed, title: input.title + (vol ? ` ${vol}` : ""), author: input.author }).catch(() => null),
    input.title.trim() ? olBook({ title: input.title, author: input.author }) : Promise.resolve(null),
    !typed && input.title.trim() ? olEdition({ title: input.title, author: input.author, lang: input.lang, format: fmt, volume: vol }) : Promise.resolve(null),
    typed ? olIsbnBook(typed) : Promise.resolve(null), // Open Library's record for exactly this ISBN
  ]);
  // Amazon's page for exactly this ISBN (Marc, 18 Dec 2026): description, pages and authors when the catalogues lack them.
  const az = typed ? await amazonBook(typed).catch(() => null) : null;
  const v = g?.volumeInfo as (NonNullable<typeof g>["volumeInfo"] & { publisher?: string; publishedDate?: string }) | undefined;
  const gIsbn = v?.industryIdentifiers?.find(x => x.type === "ISBN_13")?.identifier || v?.industryIdentifiers?.find(x => x.type === "ISBN_10")?.identifier || "";
  // Google's record is for exactly our ISBN (not a title match that may be another edition)?
  const gExact = !!typed && !!v?.industryIdentifiers?.some(x => x.identifier.replace(/[^0-9X]/gi, "") === typed);
  let isbn = typed || oe?.isbn || gIsbn;
  // 2. Synopsis: the publisher's text as Google Books gives it.
  const gFacts = v?.description ? { title: v.title, authors: v.authors, publisher: v.publisher, year: v.publishedDate?.slice(0, 4), pages: v.pageCount, synopsis: v.description.replace(/<[^>]+>/g, " ").slice(0, 1500), sources: ["books.google.com"] } : null;
  const title = input.title.trim() || v?.title || ol?.title || "";
  if (!title) return { error: "not-found" };
  // Writer: typed by us, or from a record for exactly this ISBN. Never from a title-only match ("Saga" ≠ "Saga of Tanya the Evil").
  const author = input.author.trim() || (typed
    ? uniqAuthors(gExact && v?.authors?.length ? v.authors : oib?.authors.length ? oib.authors : az?.authors.length ? az.authors : []).join(", ")
    : "");
  let isbn_src: AiFillResult["isbn_src"] = typed ? undefined : "check";
  if (!isbn) isbn_src = undefined;
  // Sure of the ISBN only if it was typed (or is on our invoice), or two independent sources give the same one.
  const isbn_sure = !!typed || (!!isbn && [oe?.isbn, gIsbn && gIsbn.length === 13 ? gIsbn : "", ol?.isbn].filter(x => x === isbn).length >= 2);
  // 3. Description: the publisher's text from Google Books, as it is, in the field of its language. None → empty (we write it).
  const facts = gFacts && (!typed || gExact || !isbn || gIsbn === isbn) ? gFacts : null;
  // Google's text, else Amazon's (always English: it goes in the English field; the Slovenian site shows it until we write one).
  const d = input.noDesc ? null
    : facts ? (input.lang === "sl" ? { sl: facts.synopsis, en: "" } : { sl: "", en: facts.synopsis })
    : az?.description ? { sl: "", en: az.description } : null;
  // 4. Cover and pages of that exact edition.
  const p = { title, author, isbn };
  const [found, edPages] = await Promise.all([findCover(p).catch(() => null),
    oe?.isbn === isbn && oe.pages ? Promise.resolve(oe.pages) : typed && isbn === typed ? Promise.resolve(oib?.pages || 0) : isbn ? olIsbnBook(isbn).then(x => x?.pages || 0) : Promise.resolve(0)]);
  const cover = found || null;
  const catPages = !typed || gExact ? v?.pageCount || 0 : 0;
  const azPages = typed && isbn === typed && az?.pages && az.pages >= 24 ? az.pages : 0;   // Amazon: the page of exactly this ISBN
  let pages = edPages || catPages || azPages || 0;
  // Where the page count came from: the record for our ISBN, the edition a catalogue picked, a title search, or a cited web page.
  let pages_src: AiFillResult["pages_src"] = edPages ? (typed && isbn === typed ? "isbn" : "edition") : catPages ? (gExact ? "isbn" : "catalogue") : azPages ? "isbn" : undefined;
  if (pages && pages < 40 && fmt !== "issue") { pages = 0; pages_src = undefined; } // under 40 pages is a single issue: wrong edition
  // 5. Price: our Pinceel invoice for this ISBN > Google's list price. Never estimated.
  let price: string | undefined, price_src: AiFillResult["price_src"];
  if (isbn) {
    const [hit] = await sql<{ sp: number }[]>`select (l->>'sp_cents')::int as sp from boxes, jsonb_array_elements(lines) l
      where l->>'isbn' = ${isbn} and (l->>'sp_cents')::int > 0 order by boxes.id desc limit 1`.catch(() => []);
    if (hit) { price = (hit.sp / 100).toFixed(2); price_src = "invoice"; }
  }
  const lp = g?.saleInfo?.listPrice?.amount || g?.saleInfo?.retailPrice?.amount;
  if (!price && lp) { price = lp.toFixed(2); price_src = "list"; }
  const res: AiFillResult = {
    ai: d || input.noDesc ? "" : "nofacts",
    price, price_src, isbn_src, isbn_sure, pages_src,
    title, author, isbn: isbn || undefined, pages: pages || undefined,
    image_url: cover || undefined, description_sl: d?.sl, description_en: d?.en,
  };
  console.log("aiFill", JSON.stringify({ title, fmt, vol, edition: oe ? `${oe.publisher} ${oe.year} ${oe.pages}p` : "", google: !!g, ol: !!ol, desc: !!d, cover: !!cover, isbn, pages, price, price_src }));
  return res;
}

/* ---------- events and Book of the Month (newsletter, website) ---------- */
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export async function saveEvent(f: FormData) {
  await guard();
  const id = n(f, "id");
  const day = s(f, "day", 10);
  const titleSl = s(f, "title_sl", 200), titleEn = s(f, "title_en", 200);
  if (!ISO.test(day) || !(titleSl || titleEn)) return;
  const rep = s(f, "repeat", 10);
  const repeat = ["weekly", "biweekly", "monthly"].includes(rep) ? rep : "";
  const until = repeat && ISO.test(s(f, "until", 10)) ? s(f, "until", 10) : null;
  const v = {
    day, time: s(f, "time", 20), title_sl: titleSl, title_en: titleEn,
    body_sl: s(f, "body_sl", 1500), body_en: s(f, "body_en", 1500), repeat, weekly: repeat !== "", until, kind: "", product_id: null,
    highlighted: f.get("highlighted") === "on",
  };
  const [row] = id
    ? await sql<{ id: number }[]>`update events set ${sql(v)} where id = ${id} returning id`
    : await sql<{ id: number }[]>`insert into events ${sql(v)} returning id`;
  const m = s(f, "photo", 12_000_000).match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (row && m) await sql`update events set image_mime = ${m[1]}, image = ${Buffer.from(m[2], "base64")}, image_v = ${Date.now()} where id = ${row.id}`;
  // Only one highlighted event at a time: starring this one takes the star from the others.
  if (row && v.highlighted) await sql`update events set highlighted = false where highlighted and id <> ${row.id}`;
  done("/admin/events", "/sl", "/en");
}
export async function deleteEvent(f: FormData) {
  await guard();
  await sql`delete from events where id = ${n(f, "id")}`;
  done("/admin/events");
}
/** Book of the Month: picked from a search list ("Title · Author [#123]"); the "why" texts are typed by the team. */
export async function saveBookOfMonth(f: FormData) {
  await guard();
  const month = s(f, "month", 10);
  if (!/^\d{4}-\d{2}-01$/.test(month)) return;
  const pid = Number(s(f, "product", 300).match(/\[#(\d+)\]$/)?.[1]) || null;
  if (!pid) return;
  const time = s(f, "club_time", 10) || "19:00";
  await sql`insert into book_of_month (month, product_id, why_sl, why_en, club_time)
            values (${month}, ${pid}, ${s(f, "why_sl", 2000)}, ${s(f, "why_en", 2000)}, ${time})
            on conflict (month) do update set product_id = excluded.product_id, why_sl = excluded.why_sl, why_en = excluded.why_en,
              club_time = excluded.club_time, updated_at = now()`;
  done("/admin/events", "/admin");
}

/* ---------- website texts (Admin → Texts, Marc 14 Dec 2026) ---------- */
/** Saves the texts of one group. A text equal to the code's default is not stored. When only one language of a text
 *  changes, the other is marked to check (English for Marc, Slovenian for Izar); changing a text, or ticking "fine", clears its mark. */
export async function saveTexts(f: FormData) {
  await guard();
  const { getTextStore, defaultTexts, leaves } = await import("@/lib/texts");
  const group = s(f, "group", 20);
  const cur = await getTextStore();
  const store = { sl: { ...cur.sl }, en: { ...cur.en }, check: { en: new Set(cur.check.en), sl: new Set(cur.check.sl) } };
  const defs = { sl: new Map(leaves(await defaultTexts(group, "sl"), group)), en: new Map(leaves(await defaultTexts(group, "en"), group)) };
  const keys = new Set([...defs.sl.keys(), ...defs.en.keys()]);
  for (const k of keys) {
    const changed: Record<"sl" | "en", boolean> = { sl: false, en: false };
    for (const l of ["sl", "en"] as const) {
      if (!f.has(`${l}:${k}`) || !defs[l].has(k)) continue;
      const v = String(f.get(`${l}:${k}`) ?? "").replace(/\r\n/g, "\n").trim().slice(0, 5000);
      const before = store[l][k] ?? defs[l].get(k)!;
      if (v === before.trim() || !v) continue;
      changed[l] = true;
      if (v === defs[l].get(k)) delete store[l][k]; else store[l][k] = v;
    }
    for (const l of ["sl", "en"] as const) {
      const other = l === "sl" ? "en" : "sl";
      if (changed[l]) { store.check[l].delete(k); if (!changed[other] && defs[other].has(k)) store.check[other].add(k); }
      if (f.get(`ok-${l}:${k}`) === "on") store.check[l].delete(k);
    }
  }
  const value = { sl: store.sl, en: store.en, check: { en: [...store.check.en], sl: [...store.check.sl] } };
  await sql`insert into settings values ('texts', ${sql.json(value)}) on conflict (key) do update set value = excluded.value`;
  revalidateTag("site");
  revalidatePath("/admin/texts");
}

/* ---------- drinks (Marc, 22 Dec 2026): stock like comics, sold at the till; cost per unit from what we paid ---------- */
/** A new drink: name, the price we sell it at, and optionally the first purchase (units + what we paid in total). */
export async function addDrink(f: FormData) {
  await guard();
  const name = s(f, "name", 80);
  const price = euroCents(s(f, "price"));
  if (!name || !price) redirect("/admin/drinks?err=new");
  const poured = f.get("poured") === "on";
  const units = poured ? 0 : Math.max(0, Math.min(9999, Math.floor(n(f, "units") || 0)));
  const paid = !poured && s(f, "paid") ? euroCents(s(f, "paid"), true) : null;
  const cost = poured ? 0 : units > 0 && paid !== null ? Math.round(paid / units) : null;
  const base = `pijaca-${name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  const [taken] = await sql`select 1 from products where slug = ${base}`;
  await sql`insert into products (slug, title, price_cents, kind, stock, min_stock, online, cost_cents, lang, poured)
    values (${taken ? `${base}-${Date.now() % 10000}` : base}, ${name}, ${price}, 'drink', ${cost !== null ? units : 0}, 0, false, ${cost}, '', ${poured})`;
  done("/admin/drinks", "/admin/till");
  redirect("/admin/drinks");
}
/** We bought more: units + what we paid in total. The cost per unit becomes the average of what's on the shelf and the new ones. */
export async function buyDrink(f: FormData) {
  await guard();
  const id = n(f, "id");
  const units = Math.max(0, Math.min(9999, Math.floor(n(f, "units") || 0)));
  const paid = euroCents(s(f, "paid"), true);
  if (!id || !units || paid === null) redirect("/admin/drinks?err=buy");
  await sql`update products set
      cost_cents = round((greatest(stock, 0) * coalesce(cost_cents, 0) + ${paid}) / (greatest(stock, 0) + ${units})::numeric)::int,
      stock = greatest(stock, 0) + ${units}, updated_at = now()
    where id = ${id} and kind = 'drink'`;
  done("/admin/drinks", "/admin/till", "/admin");
  redirect(`/admin/drinks?ok=${id}`);
}
/** Sale price, or a stock correction (a count after an event, a broken bottle…). */
export async function editDrink(f: FormData) {
  await guard();
  const id = n(f, "id");
  const price = euroCents(s(f, "price"));
  const stock = s(f, "stock") === "" ? null : Math.max(0, Math.floor(n(f, "stock")));
  if (price) await sql`update products set price_cents = ${price}, updated_at = now() where id = ${id} and kind = 'drink'`;
  if (stock !== null) await sql.begin(async tx => {
    const [p] = await tx<{ stock: number; cost_cents: number | null }[]>`select stock, cost_cents from products where id = ${id} and kind = 'drink' and not poured for update`;
    if (!p) return;
    // Fewer than on the list (we drank some, one broke): those count as material this month at their cost per unit.
    if (stock < p.stock) await tx`insert into drink_used (product_id, qty, cost_cents) values (${id}, ${p.stock - stock}, ${(p.stock - stock) * (p.cost_cents ?? 0)})`;
    await tx`update products set stock = ${stock}, updated_at = now() where id = ${id}`;
  });
  done("/admin/drinks", "/admin/till", "/admin");
  redirect("/admin/drinks");
}
/** A stock correction made by mistake: put the units back and take their cost off the month. */
export async function undoDrinkUsed(f: FormData) {
  await guard();
  await sql.begin(async tx => {
    const [u] = await tx<{ product_id: number; qty: number }[]>`delete from drink_used where id = ${n(f, "id")} returning product_id, qty`;
    if (u) await tx`update products set stock = stock + ${u.qty}, updated_at = now() where id = ${u.product_id}`;
  });
  done("/admin/drinks", "/admin/till", "/admin");
  redirect("/admin/drinks");
}
/** Remove a drink we no longer sell. One that was ever sold stays (its sales need it): it only leaves the till. */
export async function deleteDrink(f: FormData) {
  await guard();
  const id = n(f, "id");
  const [sold] = await sql`select 1 from order_items where product_id = ${id} limit 1`;
  if (sold) await sql`update products set stock = 0, min_stock = -1, updated_at = now() where id = ${id} and kind = 'drink'`;
  else await sql`delete from products where id = ${id} and kind = 'drink'`;
  done("/admin/drinks", "/admin/till");
  redirect("/admin/drinks");
}

/* ---------- bottles (Marc, 22 Dec 2026): glasses and cocktails are poured from bottles; a bottle's cost counts when it is finished ---------- */
/** We bought bottles: name (e.g. "Coca-Cola 1,5 l"), how many, what we paid for all of them. */
export async function addBottles(f: FormData) {
  await guard();
  const name = s(f, "name", 60);
  const count = Math.max(1, Math.min(50, Math.floor(n(f, "count") || 1)));
  const paid = euroCents(s(f, "paid"), true);
  if (!name || paid === null) redirect("/admin/drinks?err=bottle");
  const each = Math.round(paid / count);
  for (let i = 0; i < count; i++) await sql`insert into bottles (name, cost_cents) values (${name}, ${i === count - 1 ? paid - each * (count - 1) : each})`;
  done("/admin/drinks", "/admin");
  redirect("/admin/drinks?ok=b");
}
/** A bottle is empty: the oldest unfinished one with that name; its price becomes this month's material. */
export async function finishBottle(f: FormData) {
  await guard();
  const name = s(f, "name", 60);
  await sql`update bottles set finished_at = now() where id = (select id from bottles where name = ${name} and finished_at is null order by bought_at, id limit 1)`;
  done("/admin/drinks", "/admin");
  redirect("/admin/drinks");
}
/** Pressed "finished" by mistake. */
export async function unfinishBottle(f: FormData) {
  await guard();
  await sql`update bottles set finished_at = null where id = ${n(f, "id")}`;
  done("/admin/drinks", "/admin");
  redirect("/admin/drinks");
}
/** Entered by mistake: take one unfinished bottle with that name off the list. */
export async function removeBottle(f: FormData) {
  await guard();
  const name = s(f, "name", 60);
  await sql`delete from bottles where id = (select id from bottles where name = ${name} and finished_at is null order by bought_at desc, id desc limit 1)`;
  done("/admin/drinks", "/admin");
  redirect("/admin/drinks");
}
/** Switch a drink between "by the unit" (beer: stock and cost per unit) and "poured from bottles" (no stock, no cost per glass). */
export async function setPoured(f: FormData) {
  await guard();
  const poured = f.get("poured") === "1";
  await sql`update products set poured = ${poured}, cost_cents = ${poured ? 0 : null}, stock = 0, updated_at = now() where id = ${n(f, "id")} and kind = 'drink'`;
  done("/admin/drinks", "/admin/till", "/admin");
  redirect("/admin/drinks");
}
