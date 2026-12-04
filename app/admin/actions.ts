"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { COOKIE, isAdmin, makeSession, passwordMatches, verifySession } from "@/lib/auth";
import { euro, nowInLjubljana } from "@/lib/format";
import { teaser } from "@/components/ProductCard";

async function guard() {
  const c = (await cookies()).get(COOKIE)?.value;
  if (!(await verifySession(c))) redirect("/admin/login");
}
const s = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);
const n = (f: FormData, k: string) => Number(f.get(k) || 0);
const done = (...paths: string[]) => { for (const p of paths) revalidatePath(p); };

/* ---------- session ---------- */
export async function login(_: { error?: string }, f: FormData): Promise<{ error?: string }> {
  const user = s(f, "user", 20);
  if (!isAdmin(user) || !passwordMatches(user, s(f, "password", 200))) return { error: "wrong" };
  const { value, maxAge } = await makeSession(user);
  (await cookies()).set(COOKIE, value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge, path: "/" });
  redirect("/admin");
}
export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/admin/login");
}
export async function setAdminLang(f: FormData) {
  (await cookies()).set("admin_lang", s(f, "lang") === "en" ? "en" : "sl", { path: "/", maxAge: 31536000 });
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
  if (field === "online") await sql`update products set online = not online where id = ${n(f, "id")}`;
  if (field === "featured") await sql`update products set featured = not featured where id = ${n(f, "id")}`;
  done("/admin/inventory");
}
const slugify = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export async function saveProduct(f: FormData) {
  await guard();
  const id = n(f, "id");
  const title = s(f, "title", 300) || "Brez naslova";
  const author = s(f, "author", 300);
  const slug = slugify(s(f, "slug", 200) || `${author.split(",")[0]} ${title}`) || `izdelek-${Date.now()}`;
  const v = {
    slug, title, author,
    price_cents: Math.round(Number(String(f.get("price") || "0").replace(",", ".")) * 100) || 0,
    lang: s(f, "lang", 5) || "en", kind: s(f, "kind", 20) || "comic", badge: s(f, "badge", 20),
    description_sl: s(f, "description_sl", 5000), description_en: s(f, "description_en", 5000), image_url: s(f, "image_url", 1000),
    stock: Math.max(0, n(f, "stock")), min_stock: Math.max(0, n(f, "min_stock")),
    supplier_id: n(f, "supplier_id") || null, online: f.get("online") === "on", featured: f.get("featured") === "on",
  };
  if (id) await sql`update products set ${sql(v)}, updated_at = now() where id = ${id}`;
  else await sql`insert into products ${sql(v)}`;
  done("/admin/inventory");
  redirect("/admin/inventory");
}
export async function deleteProduct(f: FormData) {
  await guard();
  await sql`delete from products where id = ${n(f, "id")}`;
  done("/admin/inventory");
  redirect("/admin/inventory");
}

/* ---------- supply ---------- */
export async function markOrdered(f: FormData) {
  await guard();
  const supplier = n(f, "supplier_id") || null;
  const lines: { product_id?: number; request_id?: number; title: string; qty: number }[] = JSON.parse(s(f, "lines", 20000) || "[]");
  await sql`insert into purchase_orders (supplier_id, lines) values (${supplier}, ${sql.json(lines)})`;
  for (const l of lines) {
    if (l.product_id) await sql`update products set on_order = ${l.qty} where id = ${l.product_id}`;
    if (l.request_id) await sql`update requests set status = 'ordered' where id = ${l.request_id}`;
  }
  done("/admin/supply", "/admin");
}
export async function receivePO(f: FormData) {
  await guard();
  const [po] = await sql<{ lines: { product_id?: number; request_id?: number; qty: number }[] }[]>`update purchase_orders set status = 'received' where id = ${n(f, "id")} returning lines`;
  for (const l of po?.lines || []) {
    if (l.product_id) await sql`update products set stock = stock + ${l.qty}, on_order = 0, updated_at = now() where id = ${l.product_id}`;
    if (l.request_id) await sql`update requests set status = 'arrived' where id = ${l.request_id}`;
  }
  done("/admin/supply", "/admin", "/admin/inventory");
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
  if (status) await sql`update requests set status = ${status} where id = ${n(f, "id")}`;
  if (f.has("supplier_id")) await sql`update requests set supplier_id = ${n(f, "supplier_id") || null} where id = ${n(f, "id")}`;
  done("/admin/supply", "/admin");
}
export async function saveSupplier(f: FormData) {
  await guard();
  const v = { name: s(f, "name", 200) || "?", email: s(f, "email", 200), phone: s(f, "phone", 100), notes: s(f, "notes", 2000) };
  const id = n(f, "id");
  if (id) await sql`update suppliers set ${sql(v)} where id = ${id}`;
  else await sql`insert into suppliers ${sql(v)}`;
  done("/admin/supply");
}

/* ---------- orders ---------- */
export async function setOrderStatus(f: FormData) {
  await guard();
  const status = s(f, "status", 20);
  const id = n(f, "id");
  if (!["new", "paid", "ready", "done", "cancelled"].includes(status)) return;
  const [prev] = await sql<{ status: string }[]>`select status from orders where id = ${id}`;
  await sql`update orders set status = ${status} where id = ${id}`;
  // A cancelled order puts its copies back on the shelf (only if they had been taken off)
  if (status === "cancelled" && prev && !["cancelled", "pending_payment"].includes(prev.status))
    await sql`update products p set stock = p.stock + oi.qty, updated_at = now() from order_items oi where oi.order_id = ${id} and oi.product_id = p.id`;
  done("/admin/inventory");
  done("/admin/orders", "/admin");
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
  if (p) {
    const [o] = await sql<{ id: number }[]>`
      insert into orders (name, email, channel, payment, status, total_cents, shipping)
      values ('Štacuna', '', 'shop', ${pay}, 'done', ${p.price_cents * qty}, 'pickup') returning id`;
    await sql`insert into order_items (order_id, product_id, title, qty, price_cents) values (${o.id}, ${p.id}, ${`${p.author}: ${p.title}`}, ${qty}, ${p.price_cents})`;
    await sql`update products set stock = greatest(0, stock - ${qty}), updated_at = now() where id = ${p.id}`;
  }
  done("/admin/till", "/admin/inventory", "/admin");
  redirect(`/admin/till?sold=${id}${s(f, "q") ? `&q=${encodeURIComponent(s(f, "q"))}` : ""}`);
}
export async function undoSale(f: FormData) {
  await guard();
  const id = n(f, "id");
  const [o] = await sql<{ id: number }[]>`update orders set status = 'cancelled' where id = ${id} and channel = 'shop' and status = 'done' returning id`;
  if (o) await sql`update products p set stock = p.stock + oi.qty, updated_at = now() from order_items oi where oi.order_id = ${id} and oi.product_id = p.id`;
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
