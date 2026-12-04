// Creates the tables and, on an empty database, loads the starting data:
// the real catalogue from the old shop, the opening hours, suppliers to fill
// in, and a first to-do list. Run with: npm run db:setup
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { catalog } from "../db/catalog.mjs";

// Load .env / .env.local when present, without extra dependencies
for (const f of [".env", ".env.local"]) {
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
if (!process.env.DATABASE_URL) {
  if (process.argv.includes("--if-configured")) {
    console.log("DATABASE_URL not set, skipping database setup.");
    process.exit(0);
  }
  console.error("DATABASE_URL is not set (see .env.example)");
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { onnotice: () => {} });
const slugify = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

await sql.file(path.join(path.dirname(new URL(import.meta.url).pathname), "../db/schema.sql"));
console.log("Tables ready.");

const GARDNERS = {
  name: "Gardners (EU) – distributer",
  notes: "Izbrani distributer za nove angleške stripe in grafične romane. Račun odpri z uradnim e-naslovom štacune, nato vpiši e-pošto, rabat in minimalno naročilo.",
};
const NEW_TASKS = [
  ["Kupi domeno in uradni e-naslov štacune (Marc)", "Splet"],
  ["Poveži domeno v Vercelu in nastavi SITE_URL", "Splet"],
  ["Odpri trgovski račun pri Gardners (z uradnim e-naslovom)", "Dobava"],
  ["Inventura: preštej police v Zaloga → Inventura", "Zaloga"],
  ["Kampanja »Prodaj, kar je na polici«: pripravi objave v Marketingu", "Marketing"],
];

// Loads a prepared post calendar (db/campaigns/*.json: day, channel, format, idea, books) as a campaign
async function importCampaign(name, goal, file) {
  const rows = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "../db/campaigns", file), "utf8"));
  const days = rows.map(r => r.day).sort();
  const [c] = await sql`insert into campaigns (name, goal, starts, ends) values (${name}, ${goal}, ${days[0]}, ${days.at(-1)}) returning id`;
  for (const r of rows) {
    const first = String(r.books || "").split(";")[0].trim();
    const [p] = first ? await sql`select id from products where title ilike ${first} limit 1` : [];
    const text = [r.format ? `${r.format}: ${r.idea}` : r.idea, r.books ? `Knjige: ${r.books}` : ""].filter(Boolean).join("\n");
    await sql`insert into posts (day, channel, text, product_id, campaign_id) values (${r.day}, ${String(r.channel || "Instagram").slice(0, 30)}, ${text}, ${p?.id ?? null}, ${c.id})`;
  }
  console.log(`Loaded campaign ${name}: ${rows.length} posts.`);
}

// One-time data updates for databases seeded earlier
const done = new Set((await sql`select key from settings where key like 'migration:%'`).map(r => r.key));
async function once(key, fn) {
  if (done.has(key)) return;
  await fn();
  await sql`insert into settings values (${key}, ${sql.json(true)}) on conflict do nothing`;
}
const [{ n }] = await sql`select count(*)::int as n from products`;
if (n > 0) {
  // Dec 2026: Mon–Fri 9–15, Saturday 10–18
  await once("migration:hours-2026-12", async () => {
    for (let d = 0; d < 5; d++) await sql`update hours set opens = '09:00', closes = '15:00' where dow = ${d}`;
    await sql`update hours set is_open = true, opens = '10:00', closes = '18:00' where dow = 5`;
    await sql`update settings set value = ${sql.json({ sl: "Novo: odprto tudi ob sobotah, 10–18.", en: "New: we're open on Saturdays too, 10–18." })} where key = 'announcement' and value::text like '%10–14%'`;
    console.log("Updated hours to Mon–Fri 9–15, Sat 10–18.");
  });
  await once("migration:gardners-2026-12", async () => {
    await sql`insert into suppliers (name, notes) select ${GARDNERS.name}, ${GARDNERS.notes} where not exists (select 1 from suppliers where name ilike 'Gardners%')`;
    for (const [t, a] of NEW_TASKS) await sql`insert into tasks (text, area) values (${t}, ${a})`;
    console.log("Added Gardners and launch tasks.");
  });
  // Marc (4. 12.): empty the marketing campaigns for now; they come back once stock and Instagram are ready
  await once("migration:empty-campaigns-2026-12-04", async () => {
    await sql`delete from posts where campaign_id is not null`;
    await sql`delete from campaigns`;
    console.log("Emptied marketing campaigns.");
  });
  console.log(`Database already has ${n} products; not seeding.`);
  await sql.end();
  process.exit(0);
}

const sup = {};
await sql`insert into suppliers (name, notes) values (${GARDNERS.name}, ${GARDNERS.notes})`;
for (const s of [
  { key: "own", name: "Stripolis – lastna izdaja", notes: "Naše knjige in merch (Lunaček, Orial, skodelice). Ponatis ali vprašaj Izarja." },
  { key: "slo", name: "Slovenske založbe", notes: "Začasno: razdeli na prave slovenske založbe (npr. Graffit za Graščino) in vpiši e-pošto." },
  { key: "imp", name: "Uvoz – angleške izdaje", notes: "Začasno: distributer ali založbe, od koder uvažamo angleške izdaje. Vpiši e-pošto in pogoje." },
]) {
  const [row] = await sql`insert into suppliers (name, notes) values (${s.name}, ${s.notes}) returning id`;
  sup[s.key] = row.id;
}

const featured = new Set(["Graščina: Poldan", "Vampirček gre v šolo", "My Favorite Thing is Monsters", "Muesli in ruesbe", "Beautiful Darkness", "Alanova vojna"]);
const used = new Set();
for (const p of catalog) {
  let slug = slugify(`${p.author.split(",")[0]} ${p.title}`);
  while (used.has(slug)) slug += "-2";
  used.add(slug);
  const supplier = p.kind === "merch" || /Lunaček|Orial/.test(p.author + p.title) ? sup.own : p.lang === "sl" ? sup.slo : sup.imp;
  await sql`insert into products
    (slug, author, title, price_cents, lang, kind, badge, description_sl, description_en, image_url, stock, min_stock, supplier_id, online, featured)
    values (${slug}, ${p.author}, ${p.title}, ${Math.round(p.price * 100)}, ${p.lang}, ${p.kind}, ${p.badge}, ${p.sl}, ${p.en}, ${p.img}, 1, 1, ${supplier}, true, ${featured.has(p.title)})`;
}
console.log(`Loaded ${catalog.length} products.`);
await sql`insert into settings values ('migration:campaign-bozic-2026', 'true'), ('migration:empty-campaigns-2026-12-04', 'true') on conflict do nothing`;

// Opening hours (Dec 2026): Mon–Fri 9–15, Saturday 10–18.
const hrs = [[0, true, "09:00", "15:00", "Izar"], [1, true, "09:00", "15:00", "Izar"], [2, true, "09:00", "15:00", "Izar"], [3, true, "09:00", "15:00", "Izar"], [4, true, "09:00", "15:00", "Izar"], [5, true, "10:00", "18:00", "Marc"], [6, false, "10:00", "18:00", ""]];
for (const [dow, open, o, c, staff] of hrs) await sql`insert into hours values (${dow}, ${open}, ${o}, ${c}, ${staff}) on conflict (dow) do nothing`;

const tasks = [
  ["Preštej police in vpiši pravo zalogo (zdaj je povsod 1)", "Zaloga"],
  ["Vpiši prave dobavitelje: e-pošta, rabat, minimalno naročilo", "Dobava"],
  ["Google Business profil: posodobi ure, dodaj fotografije in soboto", "Marketing"],
  ["Fotografiraj izlog in police za Instagram", "Marketing"],
  ["Ustvari Stripe račun in dodaj ključe, da bo spletno plačilo delovalo", "Splet"],
  ["Preusmeri domeno striparnastripolis.com na novo stran", "Splet"],
  ["Ugasni staro Ecwid trgovino, ko nova deluje", "Splet"],
];
for (const [t, a] of [...tasks, ...NEW_TASKS]) await sql`insert into tasks (text, area) values (${t}, ${a})`;

await sql`insert into settings values ('announcement', ${sql.json({ sl: "Novo: odprto tudi ob sobotah, 10–18.", en: "New: we're open on Saturdays too, 10–18." })}) on conflict do nothing`;
console.log("Hours, suppliers, tasks and announcement loaded.");
for (const k of ["migration:hours-2026-12", "migration:gardners-2026-12"]) await sql`insert into settings values (${k}, 'true') on conflict do nothing`;
await sql.end();
