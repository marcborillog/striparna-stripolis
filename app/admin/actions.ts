"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { COOKIE, makeSession, passwordMatches, verifySession } from "@/lib/auth";
import { nowInLjubljana } from "@/lib/format";

async function guard() {
  const c = (await cookies()).get(COOKIE)?.value;
  if (!(await verifySession(c))) redirect("/admin/login");
}
const s = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);
const n = (f: FormData, k: string) => Number(f.get(k) || 0);
const done = (...paths: string[]) => { for (const p of paths) revalidatePath(p); };

/* ---------- session ---------- */
export async function login(_: { error?: string }, f: FormData): Promise<{ error?: string }> {
  if (!passwordMatches(s(f, "password", 200))) return { error: "wrong" };
  const { value, maxAge } = await makeSession();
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
  if (["new", "paid", "ready", "done", "cancelled"].includes(status)) await sql`update orders set status = ${status} where id = ${n(f, "id")}`;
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
