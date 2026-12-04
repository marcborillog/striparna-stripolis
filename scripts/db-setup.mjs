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

const [{ n }] = await sql`select count(*)::int as n from products`;
if (n > 0) {
  console.log(`Database already has ${n} products; not seeding.`);
  await sql.end();
  process.exit(0);
}

const sup = {};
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

// Weekday hours as published on the old site (Mon–Fri 9–18); Saturday is new.
const hrs = [[0, true, "09:00", "18:00", "Izar"], [1, true, "09:00", "18:00", "Izar"], [2, true, "09:00", "18:00", "Izar"], [3, true, "09:00", "18:00", "Izar"], [4, true, "09:00", "18:00", "Izar"], [5, true, "10:00", "14:00", "Marc"], [6, false, "10:00", "14:00", ""]];
for (const [dow, open, o, c, staff] of hrs) await sql`insert into hours values (${dow}, ${open}, ${o}, ${c}, ${staff}) on conflict (dow) do nothing`;

const tasks = [
  ["Potrdi delovni čas med tednom (stara stran pravi Po–Pe 9–18)", "Urnik"],
  ["Preštej police in vpiši pravo zalogo (zdaj je povsod 1)", "Zaloga"],
  ["Vpiši prave dobavitelje: e-pošta, rabat, minimalno naročilo", "Dobava"],
  ["Google Business profil: posodobi ure, dodaj fotografije in soboto", "Marketing"],
  ["Fotografiraj izlog in police za Instagram", "Marketing"],
  ["Ustvari Stripe račun in dodaj ključe, da bo spletno plačilo delovalo", "Splet"],
  ["Preusmeri domeno striparnastripolis.com na novo stran", "Splet"],
  ["Ugasni staro Ecwid trgovino, ko nova deluje", "Splet"],
];
for (const [t, a] of tasks) await sql`insert into tasks (text, area) values (${t}, ${a})`;

await sql`insert into settings values ('announcement', ${sql.json({ sl: "Novo: odprto tudi ob sobotah, 10–14.", en: "New: we're open on Saturdays too, 10–14." })}) on conflict do nothing`;
console.log("Hours, suppliers, tasks and announcement loaded.");
await sql.end();
