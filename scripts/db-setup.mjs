// Creates the tables and, on an empty database, loads the starting data:
// the real catalogue from the old shop, the opening hours, suppliers to fill
// in, and a first to-do list. Run with: npm run db:setup
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { catalog } from "../db/catalog.mjs";
import { descriptions as DESCRIPTIONS } from "../db/descriptions-2026-12-07.mjs";
import { shelf1, shelf1b, shelf1Existing } from "../db/shelf-2026-12-05.mjs";
import { featured as FEATURED } from "../db/featured-2026-12-05.mjs";
import { RECOUNT } from "../db/recount-2026-12-11.mjs";
import { PRICES_2026_12_11, PRICE_FIXES_2026_12_11, PRICE_FIXES_2026_12_11B, PRICE_FIXES_2026_12_11C } from "../db/prices-2026-12-11.mjs";
import { COST_EST_2026_12_12 } from "../db/cost-estimates-2026-12-12.mjs";
import { INFO_A, INFO_B, INFO_C, INFO_D, INFO_E, INFO_F, INFO_G, INFO_H, INFO_I } from "../db/info-2026-12-11.mjs";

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
  name: "Gardners (EU) – distributor",
  notes: "Chosen distributor for new English comics and graphic novels. Open the account with the shop's official email, then add their email, trade discount and minimum order.",
};
const NEW_TASKS = [
  ["Buy the domain and the shop's official email (Marc)", "Website"],
  ["Connect the domain in Vercel and set SITE_URL", "Website"],
  ["Open a trade account with Gardners (from the official email)", "Restock"],
  ["Stock count: count the shelves in Inventory → Count", "Inventory"],
  ["Campaign \"Sell what's on the shelf\": prepare the posts in Marketing", "Marketing"],
];

// What Izar actually has on the shelf (Marc, 4 Dec 2026). Counts not known yet, so 1 each;
// everything else is marked sold out until the Saturday check.
const ON_SHELF = [
  "guy-delisle-jerusalem", "izar-lunacek-bestije-rahlo-izbrana-dela-1995-2000", "ivan-mitrevski-volkulja-bela-in-carobni-gozd",
  "john-arcudi-rumble-1", "john-arcudi-rumble-3-immortal-coil", "joann-sfar-vampircek-gre-v-solo", "emil-ferris-my-favorite-thing-is-monsters",
  "kerascoet-beautiful-darkness", "trondheim-grascina-poldan", "trondheim-grascina-zlati-casi-poldan-komplet",
  "dora-bencevic-dekle-ki-se-ni-balo-medvedov", "orial-zlati-osli", "alan-moore-swamp-thing-1", "anne-baraou-fuc-fuk",
  "benjamin-renner-veliki-hudobni-lisjak", "brecht-evens-vaski-umetnik", "guy-delisle-factory-summers", "james-kochalka-american-elf",
  "karolina-umetnina-nec-nouga-kku-ne", "mike-mignola-hellboy-strange-places", "mike-mignola-hellboy-in-hell-complete",
  "mojmir-in-kristof-primer-izgubljene-kuharice", "nejib-haddon-hall-when-david-invented-bowie", "paco-roca-wrinkles",
  "tom-gauld-mooncop", "trondheim-grascina-somrak", "trondheim-grascina-zlati-casi",
];
async function applyShelf() {
  await sql`update products set stock = case when slug in ${sql(ON_SHELF)} then greatest(stock, 1) else 0 end, updated_at = now()`;
  // Beautiful Darkness: the shop has the Slovenian edition (translated by Stripolis)
  await sql`update products set lang = 'sl' where slug = 'kerascoet-beautiful-darkness'`;
  console.log(`Shelf updated: ${ON_SHELF.length} titles in stock, the rest sold out.`);
}

// The admin is used in English (Marc, 4 Dec 2026): translations of the data seeded in Slovenian.
const SUPPLIERS_EN = {
  "Stripolis – lastna izdaja": { name: "Stripolis – own editions", notes: "Our own books and merch (Lunaček, Orial, mugs). Reprint or ask Izar." },
  "Slovenske založbe": { name: "Slovenian publishers", notes: "Placeholder: split into the real Slovenian publishers (e.g. Graffit for Graščina) and add their emails." },
  "Uvoz – angleške izdaje": { name: "Imports – English editions", notes: "Placeholder: the distributor or publishers we import English editions from. Add email and terms." },
  "Gardners (EU) – distributer": { name: GARDNERS.name, notes: GARDNERS.notes },
};
const TASKS_EN = {
  "Potrdi delovni čas med tednom (stara stran pravi Po–Pe 9–18)": ["Confirm weekday opening hours (the old site says Mon–Fri 9–18)", true],
  "Preštej police in vpiši pravo zalogo (zdaj je povsod 1)": ["Count the shelves and enter real stock (everything is 1 for now)"],
  "Vpiši prave dobavitelje: e-pošta, rabat, minimalno naročilo": ["Enter the real suppliers: email, trade discount, minimum order"],
  "Google Business profil: posodobi ure, dodaj fotografije in soboto": ["Google Business profile: update hours, add photos and Saturday"],
  "Fotografiraj izlog in police za Instagram": ["Photograph the window and shelves for Instagram"],
  "Ustvari Stripe račun in dodaj ključe, da bo spletno plačilo delovalo": ["Create a Stripe account and add the keys so online payment works"],
  "Preusmeri domeno striparnastripolis.com na novo stran": ["Point striparnastripolis.com to the new site", true],
  "Ugasni staro Ecwid trgovino, ko nova deluje": ["Shut down the old Ecwid shop once the new one works"],
  "Kupi domeno in uradni e-naslov štacune (Marc)": ["Buy the domain and the shop's official email (Marc)"],
  "Poveži domeno v Vercelu in nastavi SITE_URL": ["Connect the domain in Vercel and set SITE_URL", true],
  "Odpri trgovski račun pri Gardners (z uradnim e-naslovom)": ["Open a trade account with Gardners (from the official email)"],
  "Inventura: preštej police v Zaloga → Inventura": ["Stock count: count the shelves in Inventory → Count"],
  "Kampanja »Prodaj, kar je na polici«: pripravi objave v Marketingu": ["Campaign \"Sell what's on the shelf\": prepare the posts in Marketing"],
};
const AREAS_EN = { Urnik: "Hours", Zaloga: "Inventory", Dobava: "Restock", Splet: "Website", Splošno: "General" };
async function translateToEnglish() {
  for (const [sl, en] of Object.entries(SUPPLIERS_EN)) await sql`update suppliers set name = ${en.name}, notes = ${en.notes} where name = ${sl}`;
  for (const [sl, [en, isDone]] of Object.entries(TASKS_EN)) {
    await sql`update tasks set text = ${en} where text = ${sl}`;
    if (isDone) await sql`update tasks set done = true where text = ${en}`;
  }
  for (const [sl, en] of Object.entries(AREAS_EN)) await sql`update tasks set area = ${en} where area = ${sl}`;
  const rows = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "../db/campaigns/bozic-2026.json"), "utf8"));
  const [c] = await sql`update campaigns set name = 'Christmas 2026 (Božič)', goal = 'Sell what is on the shelf as Christmas gifts (4–31 Dec).' where name = 'Božič 2026' returning id`;
  if (c) for (const r of rows) {
    const text = [r.format ? `${r.format}: ${r.idea}` : r.idea, r.books ? `Books: ${r.books}` : ""].filter(Boolean).join("\n");
    await sql`update posts set text = ${text} where campaign_id = ${c.id} and day = ${r.day}`;
  }
  await sql`update posts set text = 'New on the shelf: ' || substr(text, 17) where text like 'Novo na polici: %'`;
  console.log("Admin data translated to English.");
}

const BOX_SL = "Strip z naše police, ki ga naša ekipa izbere prav za osebo, ki ji ga podarjate, zapečaten v kraft ovojnici. Kateri je, izve šele, ko jo odpre. V opombo napišite, za koga je (starost, kaj rad bere, slovensko ali angleško), in poskrbimo, da bo zadetek. Zraven je kartica z našim zapisom.";
const BOX_EN = "A comic from our shelves, picked by our team for the person you're giving it to, sealed in a kraft envelope. They only find out which one when they open it. In the note, tell us who it's for (age, what they like, Slovenian or English) and we'll make it a hit. Comes with a card with our note.";
// Christmas mystery box (Marc, 5 Dec 2026): reservable like everything else; price editable in Inventory.
async function addMysteryBox() {
  const [own] = await sql`select id from suppliers where name ilike 'Stripolis%' order by id limit 1`;
  await sql`insert into products (slug, author, title, price_cents, lang, kind, badge, description_sl, description_en, image_url, stock, min_stock, supplier_id, online, featured)
    values ('skrivnostna-skatla-bozic', 'Stripolis', 'Surprise gift', 2000, '-', 'merch', 'new',
      ${BOX_SL},
      ${BOX_EN},
      '', 15, 0, ${own?.id ?? null}, true, true)
    on conflict (slug) do nothing`;
  console.log("Added the mystery box.");
}

// Adds titles counted from shelf photos; existing titles only get their stock raised.
async function addShelf(rows, existing) {
  const [imp] = await sql`select id from suppliers where name ilike 'Imports%' or name ilike 'Uvoz%' order by id limit 1`;
  const [slo] = await sql`select id from suppliers where name ilike 'Slovenian publishers%' or name ilike 'Slovenske%' order by id limit 1`;
  let added = 0;
  for (const [author, title, price, lang, stock, confirmed] of rows) {
    const slug = slugify(`${author.split(",")[0]} ${title}`);
    const [row] = await sql`insert into products (slug, author, title, price_cents, lang, kind, stock, min_stock, supplier_id, online, price_tbc)
      values (${slug}, ${author}, ${title}, ${Math.round(price * 100)}, ${lang}, 'comic', ${stock}, 1, ${lang === "sl" ? slo?.id ?? null : imp?.id ?? null}, true, ${!confirmed})
      on conflict (slug) do update set stock = greatest(products.stock, excluded.stock) returning (xmax = 0) as inserted`;
    if (row.inserted) added++;
  }
  for (const [slug, n] of Object.entries(existing)) await sql`update products set stock = greatest(stock, ${n}), updated_at = now() where slug = ${slug}`;
  console.log(`Shelf photos: ${added} new titles, ${Object.keys(existing).length} existing restocked.`);
}

async function fillDescriptions() {
  let n = 0;
  for (const [slug, sl, en] of DESCRIPTIONS) {
    const r = await sql`update products set description_sl = ${sl}, description_en = ${en}, updated_at = now()
      where slug = ${slug} and coalesce(description_en, '') = '' and coalesce(description_sl, '') = ''`;
    n += r.count;
  }
  console.log(`Descriptions: ${n} filled.`);
}

async function applyFeatured() {
  await sql`update products set featured = false, hero_rank = null`;
  for (const f of FEATURED) {
    await sql`update products set featured = true, hero_rank = ${f.hero ?? null} where slug = ${f.slug}`;
    if (f.sl) await sql`update products set description_sl = ${f.sl}, description_en = ${f.en} where slug = ${f.slug} and (description_sl = '' or description_sl is null)`;
  }
  await sql`update products set stock = greatest(stock, 2) where slug = 'emil-ferris-my-favorite-thing-is-monsters'`;
  await sql`update products set featured = true where slug = 'skrivnostna-skatla-bozic'`;
  console.log(`Featured: ${FEATURED.length} titles.`);
}

// Copies a cover file dropped into public/covers/<slug>.jpg onto its product (every build).
async function linkCovers() {
  const dir = path.join(path.dirname(new URL(import.meta.url).pathname), "../public/covers");
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    const m = f.match(/^(.+)\.(jpe?g|png|webp)$/);
    if (m) await sql`update products set image_url = ${`/covers/${f}`} where slug = ${m[1]} and image_url = ''`;
  }
}

// Covers still hotlinked from the old Ecwid shop (cloudfront) are copied into product_images, so they
// keep working once that shop closes. Runs every build; does nothing once none are left. Never fails the build.
async function selfHostCovers() {
  const rows = await sql`select id, image_url from products where image_url like 'http%'`;
  if (!rows.length) return;
  let sharp = null;
  try { sharp = (await import("sharp")).default; } catch {}
  let ok = 0;
  const started = Date.now();
  for (const r of rows) {
    if (Date.now() - started > 90_000) break;
    try {
      const res = await fetch(r.image_url, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) continue;
      let buf = Buffer.from(await res.arrayBuffer());
      let mime = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
      if (!mime.startsWith("image/") || buf.length < 2000) continue;
      if (sharp) { buf = await sharp(buf).resize({ width: 800, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer(); mime = "image/jpeg"; }
      await sql`insert into product_images (product_id, mime, data) values (${r.id}, ${mime}, ${buf})
                on conflict (product_id) do update set mime = excluded.mime, data = excluded.data, updated_at = now()`;
      await sql`update products set image_url = ${`/img/p/${r.id}?v=${Date.now()}`} where id = ${r.id}`;
      ok++;
    } catch {}
  }
  console.log(`Self-hosted ${ok} of ${rows.length} hotlinked covers.`);
}

// ISBNs for online comics that have none, from Open Library, only when title, writer and the volume number
// all match one work clearly. A wrong ISBN is worse than none, so anything unsure is left empty.
// Each product is tried once (isbn_checked), so builds stay fast.
async function backfillIsbns() {
  await sql`alter table products add column if not exists isbn_checked boolean not null default false`;
  await sql`alter table products add column if not exists format text not null default ''`;
  await sql`alter table products add column if not exists volume int`;
  const rows = await sql`select id, title, author, lang from products where online and isbn = '' and not isbn_checked and author <> '' order by id limit 80`;
  if (!rows.length) return;
  const words = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 1 && !["the", "of", "and", "vol", "volume", "book", "hc", "tp"].includes(w));
  const num = s => (s.match(/\d+/g) || []).pop() || "";
  let ok = 0;
  const started = Date.now();
  for (const p of rows) {
    if (Date.now() - started > 90_000) break;
    try {
      const writer = p.author.split(/[,&/]| in | and /)[0].trim();
      const u = `https://openlibrary.org/search.json?title=${encodeURIComponent(p.title)}&author=${encodeURIComponent(writer)}&fields=title,author_name,isbn,language&limit=5`;
      const res = await fetch(u, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "StriparnaStripolis/1.0 (shop catalogue)" } });
      if (!res.ok) continue;
      const docs = (await res.json()).docs || [];
      const want = words(p.title);
      const hit = docs.find(d => {
        const got = words(d.title || "");
        const same = want.filter(w => got.includes(w)).length / Math.max(want.length, got.length);
        const byWriter = (d.author_name || []).some(a => words(a).some(w => words(writer).includes(w)));
        return same >= 0.8 && byWriter && num(d.title || "") === num(p.title);
      });
      const lang3 = p.lang === "sl" ? "slv" : p.lang === "en" ? "eng" : "";
      // Only works with one or two editions: with more, we can't tell which edition is on our shelf.
      const isbns = hit ? [...new Set((hit.isbn || []).filter(i => /^97[89]\d{10}$/.test(i)))] : [];
      const isbn = isbns.length >= 1 && isbns.length <= 2 ? isbns[0] : "";
      if (isbn && (!lang3 || (hit.language || []).includes(lang3))) { await sql`update products set isbn = ${isbn} where id = ${p.id}`; ok++; }
      await sql`update products set isbn_checked = true where id = ${p.id}`;
    } catch {}
  }
  console.log(`Found ISBNs for ${ok} of ${rows.length} comics.`);
}

// Weights for postage. For comics with an ISBN and no weight yet, Open Library gives the page count, binding,
// size and sometimes the real weight; otherwise we estimate pages × page area × paper + cover
// (same formula as lib/shipping.ts). A weight typed in the admin (weight_src = manual) is never touched.
function estimateGrams(pages, hardcover, w, h) {
  if (!pages || pages < 4) return null;
  const area = ((w > 5 ? w : 17) / 100) * ((h > 5 ? h : 26) / 100);
  return Math.round((pages * area * 50 + (hardcover ? 150 : 30)) * 1.15);  // +15 % safety margin
}
function olGrams(txt) {
  const m = String(txt || "").toLowerCase().match(/([\d.]+)\s*(kg|kilograms?|g|grams?|lbs?|pounds?|oz|ounces?)?/);
  if (!m) return null;
  const v = Number(m[1]), u = m[2] || (v < 5 ? "kg" : "g");
  const g = u.startsWith("k") ? v * 1000 : u.startsWith("l") || u.startsWith("p") ? v * 453.6 : u.startsWith("o") ? v * 28.35 : v;
  return g > 50 && g < 8000 ? Math.round(g) : null;
}
function olSizeCm(txt) {
  const s = String(txt || "").toLowerCase();
  const nums = (s.match(/[\d.]+/g) || []).map(Number).filter(x => x > 0);
  if (nums.length < 2) return [null, null];
  const f = s.includes("inch") ? 2.54 : s.includes("mm") ? 0.1 : 1;
  const [h, w] = nums.map(x => x * f).sort((a, b) => b - a);
  return h > 8 && h < 50 ? [w, h] : [null, null];
}
async function backfillWeights() {
  const rows = await sql`select id, isbn from products where isbn <> '' and weight_g is null and not weight_checked order by id limit 120`;
  if (!rows.length) return;
  let ok = 0;
  const started = Date.now();
  for (const p of rows) {
    if (Date.now() - started > 90_000) break;
    try {
      const res = await fetch(`https://openlibrary.org/isbn/${p.isbn}.json`, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "StriparnaStripolis/1.0 (shop catalogue)" } });
      if (res.ok) {
        const e = await res.json();
        const pages = Number(e.number_of_pages) || null;
        const hard = /hard|cloth|bound/i.test(e.physical_format || "");
        const [w, h] = olSizeCm(e.physical_dimensions);
        const real = olGrams(e.weight);
        const est = estimateGrams(pages, hard, w, h);
        const grams = real || est;
        if (grams) { await sql`update products set weight_g = ${grams}, pages = coalesce(pages, ${pages}), weight_src = ${real ? "openlibrary" : "estimate"} where id = ${p.id}`; ok++; }
        else if (pages) await sql`update products set pages = coalesce(pages, ${pages}) where id = ${p.id}`;
      }
      if (res.ok || res.status === 404) await sql`update products set weight_checked = true where id = ${p.id}`;
    } catch {}
  }
  console.log(`Weights for ${ok} of ${rows.length} comics from Open Library.`);
}

// Dec 10 (Marc): ISBNs found for comics that had none (only where the English edition is clear), and
// estimated weights for those without an ISBN (Slovenian editions, sets, merch), from format and page count.
const ISBNS_2026_12_10 = { 11: "9781606999486", 14: "9781770462793", 15: "9781770461765", 22: "9781770462960", 23: "9781770462540",
  29: "9781888963144", 32: "9781770460607", 33: "9781770462083", 34: "9781770463363", 35: "9781603090384", 38: "9781506707495",
  44: "9781632156747", 45: "9781626725461", 77: "9781606998502" };
const WEIGHTS_2026_12_10 = { 4: 400, 7: 400, 8: 550, 9: 450, 10: 700, 16: 280, 19: 1500, 24: 300, 25: 700, 26: 400, 27: 350, 30: 400,
  31: 300, 36: 300, 37: 300, 40: 300, 41: 550, 42: 200, 46: 550, 47: 450, 48: 550, 49: 550, 50: 550, 51: 1100, 53: 600, 54: 3000, 55: 600,
  1: 450, 5: 400, 6: 400, 134: 550, 140: 650, 141: 650, 144: 650 };
async function applyIsbnsAndWeights() {
  for (const [id, isbn] of Object.entries(ISBNS_2026_12_10))
    await sql`update products set isbn = ${isbn}, isbn_checked = true where id = ${Number(id)} and isbn = ''`;
  for (const [id, g] of Object.entries(WEIGHTS_2026_12_10))
    await sql`update products set weight_g = ${g}, weight_src = 'estimate' where id = ${Number(id)} and weight_g is null`;
}

// ── Dec 11 2026: physical recount from zero (Marc). Its quantities replace every previous stock figure. ──
// A $ / £ cover price is sold at the same number in €, rounded up to a whole euro (14.99 → 15 €).
const recountPrice = e => e.eur != null ? Math.round(e.eur * 100) : e.usd != null ? Math.ceil(e.usd - 1e-9) * 100 : null;
const NUM_WORDS = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", i: "1", ii: "2", iii: "3", iv: "4", v: "5" };
const DROP_WORDS = new Set(["the", "of", "a", "an", "and", "in", "hc", "tp", "pb", "sc", "gn", "edition", "ed", "vol", "volume", "book", "part", "no", "deluxe", "new", "paperback", "hardcover", "box", "set", "th", "anniversary"]);
function titleKey(t) {
  const w = String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).map(x => NUM_WORDS[x] ?? x.replace(/^0+(\d)/, "$1"));
  const nums = w.filter(x => /^\d{1,3}$/.test(x));
  return { toks: new Set(w.filter(x => !DROP_WORDS.has(x) && !/^\d+$/.test(x))), num: nums.at(-1) ?? "" };
}
function titleScore(a, b) {
  const x = titleKey(a), y = titleKey(b);
  if (x.num !== y.num || !x.toks.size || !y.toks.size) return 0;
  let both = 0; for (const t of x.toks) if (y.toks.has(t)) both++;
  return both / Math.max(x.toks.size, y.toks.size);
}
const authorToks = a => new Set(String(a).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z]+/).filter(x => x.length > 2));
/** The product a recount line is: same ISBN, one of its known slugs, or (last) clearly the same title by the same author. */
function findRecounted(e, all, used) {
  const free = all.filter(p => !used.has(p.id));
  if (e.isbn) { const p = free.find(p => p.isbn === e.isbn); if (p) return p; }
  for (const sl of e.m || []) { const p = free.find(p => p.slug === sl); if (p) return p; }
  let best = null, score = 0;
  for (const p of free) {
    if (e.lang && p.lang && e.lang !== p.lang && p.lang !== "-" && e.lang !== "-") continue;
    const sc = titleScore(e.t, p.title);
    if (sc < 0.8) continue;
    const ea = authorToks(e.a), pa = authorToks(p.author);
    if (ea.size && pa.size && ![...ea].some(x => pa.has(x))) continue;
    if (sc > score) { best = p; score = sc; }
  }
  return best;
}
// withStock: the one-time count (sets every quantity, zeroes the rest). Without it: only fills empty information
// (run again under a new migration key whenever db/recount-2026-12-11.mjs gets more ISBNs, pages, prices…).
// Prices (Marc, 11 Dec): an existing "to confirm" price is not changed yet; Marc first compares the $→€ rule with the
// European price. New titles get the $→€ price, still marked "to confirm".
async function applyRecount(withStock = true) {
  const all = await sql`select id, slug, title, author, isbn, lang, kind, price_cents, price_tbc, pages, image_url, online from products`;
  const [pin] = await sql`select id from suppliers where name ilike 'pinceel%' order by id limit 1`;
  const [slo] = await sql`select id from suppliers where name ilike 'Slovenian publishers%' or name ilike 'Slovenske%' order by id limit 1`;
  const used = new Set();
  let matched = 0, added = 0;
  for (const e of RECOUNT) {
    const price = recountPrice(e);
    const p = findRecounted(e, all, used);
    if (p) {
      used.add(p.id); matched++;
      await sql`update products set stock = case when ${withStock} then ${e.q}::int else stock end,
        isbn = case when coalesce(isbn, '') = '' then ${e.isbn || ""} else isbn end,
        pages = coalesce(pages, ${e.pages ?? null}),
        publisher = case when coalesce(publisher, '') = '' then ${e.pub || ""} else publisher end,
        house = house or ${!!e.house},
        author = case when coalesce(author, '') = '' then ${e.a || ""} else author end,
        image_url = case when coalesce(image_url, '') = '' then ${e.cover || ""} else image_url end,
        format = case when coalesce(format, '') = '' then ${e.fmt || ""} else format end,
        price_tbc = case when price_cents = 0 and ${price}::int is not null then ${e.eur == null} else price_tbc end,
        price_cents = case when price_cents = 0 and ${price}::int is not null then ${price}::int else price_cents end,
        online = case when ${!!e.hide} then false when ${!!e.show} or (price_cents = 0 and ${price}::int is not null) then true else online end,
        updated_at = now()
        where id = ${p.id}`;
      if (e.fix) await sql`update products set ${sql(e.fix)} where id = ${p.id}`;
    } else if (!withStock) {
      console.log(`Recount: no product for "${e.t}" (not added outside the count)`);
    } else {
      let slug = slugify(`${(e.a || "").split(",")[0]} ${e.t}`) || `knjiga-${Date.now()}`;
      while ((await sql`select 1 from products where slug = ${slug}`).length) slug += "-2";
      const [np] = await sql`insert into products (slug, title, author, price_cents, price_tbc, lang, kind, isbn, pages, publisher, house, image_url,
          format, volume, stock, min_stock, supplier_id, online, weight_g, weight_src)
        values (${slug}, ${e.t}, ${e.a || ""}, ${price ?? 0}, ${e.eur == null}, ${e.lang || "en"}, ${e.kind || "comic"}, ${e.isbn || ""}, ${e.pages ?? null},
          ${e.pub || ""}, ${!!e.house}, ${e.cover || ""}, ${e.fmt || ""}, ${e.vol ?? null}, ${e.q}, 1,
          ${e.lang === "sl" ? slo?.id ?? null : e.lang === "en" ? pin?.id ?? null : null}, ${!e.hide},
          ${e.pages ? estimateGrams(e.pages, false) : null}, ${e.pages ? "estimate" : ""}) returning id`;
      used.add(np.id); added++;
    }
  }
  // Everything that was not counted is not in the shop (the surprise-gift envelope is a service, not a book on a shelf).
  const zero = withStock ? await sql`update products set stock = 0, updated_at = now() where id not in ${sql([...used])} and slug <> 'skrivnostna-skatla-bozic' and stock <> 0` : { count: 0 };
  // Same rule as the admin: never on the website at 0 €, and never a book without a page count.
  await sql`update products set online = false where online and (price_cents = 0 or (kind <> 'merch' and coalesce(pages, 0) = 0))`;
  await sql`update products set weight_g = ${sql`round((pages * 0.17 * 0.26 * 50 + 30) * 1.15)`}, weight_src = 'estimate' where weight_g is null and pages > 3`;
  console.log(`Recount 2026-12-11: ${matched} titles matched, ${added} added, ${zero.count} others set to 0.`);
}

// Dec 11 2026 (Marc): English titles of the recount get their final price (higher of the $→€ rule and the European
// shop price, rounded up to a whole euro) and stop being "price to confirm".
async function applyPrices20261211() {
  let n = 0;
  for (const e of PRICES_2026_12_11) {
    let [p] = await sql`select id from products where isbn = ${e.isbn} and lang = 'en' order by stock desc, id limit 1`;
    if (!p && e.m.length) [p] = await sql`select id from products where slug in ${sql(e.m)} order by stock desc, id limit 1`;
    if (!p) { console.log(`Prices: no product for "${e.t}"`); continue; }
    await sql`update products set
        online = case when price_cents = 0 and (kind = 'merch' or coalesce(pages, 0) > 0) then true else online end,
        price_cents = ${Math.round(e.eur * 100)}, price_tbc = false, updated_at = now()
      where id = ${p.id}`;
    n++;
  }
  console.log(`Prices 2026-12-11: ${n} of ${PRICES_2026_12_11.length} titles priced.`);
}

// Marc's own prices for older titles (keyed by slug); each list gets its own migration key when it grows.
async function applyPriceFixes(list) {
  for (const f of list) {
    const r = await sql`update products set price_cents = ${Math.round(f.eur * 100)}, price_tbc = false, updated_at = now() where slug = ${f.slug}`;
    if (!r.count) console.log(`Price fix: no product ${f.slug}`);
  }
}

// Fills in researched information (db/info-2026-12-11.mjs). Empty fields only, except: eur sets the price (Marc's decision)
// and ends "to confirm"; eurIfTbc only replaces a price that is still to confirm (or 0). A book that now has pages and a
// price goes on the website (same rule as the admin).
async function applyInfo(list) {
  let n = 0;
  for (const e of list) {
    let p = null;
    if (e.m?.length) [p] = await sql`select id from products where slug in ${sql(e.m)} order by stock desc, id limit 1`;
    if (!p && e.isbn) [p] = await sql`select id from products where isbn = ${e.isbn} order by stock desc, id limit 1`;
    if (!p) { console.log(`Info: no product for ${e.m?.[0] || e.isbn}`); continue; }
    const price = e.eur != null ? Math.round(e.eur * 100) : null, tbcPrice = e.eurIfTbc != null ? Math.round(e.eurIfTbc * 100) : null;
    if (e.title) await sql`update products set title = ${e.title} where id = ${p.id}`;
    if (e.force && e.en) await sql`update products set description_en = ${e.en}, description_sl = ${e.sl || ""} where id = ${p.id}`;   // our own earlier text
    await sql`update products set
        isbn = case when coalesce(isbn, '') = '' then ${e.isbn || ""} else isbn end,
        pages = coalesce(pages, ${e.pages ?? null}),
        publisher = case when coalesce(publisher, '') = '' then ${e.pub || ""} else publisher end,
        author = case when coalesce(author, '') = '' then ${e.author || ""} else author end,
        format = case when coalesce(format, '') = '' then ${e.fmt || ""} else format end,
        description_en = case when coalesce(description_en, '') = '' then ${e.en || ""} else description_en end,
        description_sl = case when coalesce(description_sl, '') = '' then ${e.sl || ""} else description_sl end,
        badge = case when ${e.badge || ""} <> '' then ${e.badge || ""} else badge end,
        house = house or ${!!e.house},
        image_url = case when coalesce(image_url, '') = '' then ${e.cover || ""} else image_url end,
        price_tbc = case when ${price}::int is not null then false when ${tbcPrice}::int is not null and (price_tbc or price_cents = 0) then false else price_tbc end,
        price_cents = case when ${price}::int is not null then ${price}::int when ${tbcPrice}::int is not null and (price_tbc or price_cents = 0) then ${tbcPrice}::int else price_cents end,
        updated_at = now()
      where id = ${p.id}`;
    await sql`update products set online = true where id = ${p.id} and not online and stock > 0 and price_cents > 0 and kind <> 'merch' and coalesce(pages, 0) > 0`;
    if (e.grams) await sql`update products set weight_g = ${e.grams}, weight_src = 'estimate' where id = ${p.id}`;
    await sql`update products set weight_g = ${sql`round((pages * 0.17 * 0.26 * 50 + 30) * 1.15)`}, weight_src = 'estimate' where id = ${p.id} and weight_g is null and pages > 3`;
    n++;
  }
  console.log(`Info: ${n} of ${list.length} products filled.`);
}

// Covers for comics that have an ISBN but no picture yet: the publisher's / Open Library's cover for that exact ISBN,
// kept as our own copy. Each product is tried once (cover_search = 'none' when nothing is found). Never fails the build.
async function coversByIsbn() {
  const rows = await sql`select id, isbn from products where coalesce(image_url, '') = '' and isbn ~ '^97[89][0-9]{10}$' and coalesce(cover_search, '') = '' order by id limit 60`;
  if (!rows.length) return;
  let sharp = null;
  try { sharp = (await import("sharp")).default; } catch {}
  let ok = 0;
  const started = Date.now();
  for (const r of rows) {
    if (Date.now() - started > 90_000) break;
    const tries = [`https://images.penguinrandomhouse.com/cover/${r.isbn}`, `https://covers.openlibrary.org/b/isbn/${r.isbn}-L.jpg?default=false`];
    let got = null;
    for (const u of tries) {
      try {
        const res = await fetch(u, { signal: AbortSignal.timeout(10_000), headers: { "user-agent": "StriparnaStripolis/1.0 (shop catalogue)" } });
        const mime = res.headers.get("content-type")?.split(";")[0] || "";
        if (!res.ok || !mime.startsWith("image/")) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 4000) continue;   // placeholders / 1×1 pixels
        got = { buf, mime }; break;
      } catch {}
    }
    try {
      if (!got) { await sql`update products set cover_search = 'none' where id = ${r.id}`; continue; }
      let { buf, mime } = got;
      if (sharp) { buf = await sharp(buf).resize({ width: 800, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer(); mime = "image/jpeg"; }
      await sql`insert into product_images (product_id, mime, data) values (${r.id}, ${mime}, ${buf})
                on conflict (product_id) do update set mime = excluded.mime, data = excluded.data, updated_at = now()`;
      await sql`update products set image_url = ${`/img/p/${r.id}?v=${Date.now()}`} where id = ${r.id}`;
      ok++;
    } catch {}
  }
  console.log(`Covers by ISBN: ${ok} of ${rows.length}.`);
}

// Loads a prepared post calendar (db/campaigns/*.json: day, channel, format, idea, books) as a campaign
// Replaces the posts of an existing campaign with a new calendar file (keeps the campaign itself).
async function replaceCampaignPosts(name, file) {
  const [c] = await sql`select id from campaigns where name = ${name} order by id limit 1`;
  if (!c) return importCampaign(name, "Sell what is on the shelf as Christmas gifts.", file);
  const rows = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "../db/campaigns", file), "utf8"));
  await sql`delete from posts where campaign_id = ${c.id}`;
  for (const r of rows) {
    const first = String(r.books || "").split(";")[0].trim();
    const [p] = first ? await sql`select id from products where title ilike ${first} limit 1` : [];
    const text = [r.format ? `${r.format}: ${r.idea}` : r.idea, r.books ? `Books: ${r.books}` : ""].filter(Boolean).join("\n");
    await sql`insert into posts (day, channel, text, product_id, campaign_id) values (${r.day}, ${String(r.channel || "Instagram").slice(0, 30)}, ${text}, ${p?.id ?? null}, ${c.id})`;
  }
  const days = rows.map(r => r.day).sort();
  await sql`update campaigns set starts = ${days[0]}, ends = ${days.at(-1)}, goal = ${"Sell the featured titles on the shelf as Christmas gifts (7–31 Dec)."} where id = ${c.id}`;
  console.log(`Campaign ${name}: ${rows.length} posts (rebuilt).`);
}

async function importCampaign(name, goal, file) {
  const rows = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "../db/campaigns", file), "utf8"));
  const days = rows.map(r => r.day).sort();
  const [c] = await sql`insert into campaigns (name, goal, starts, ends) values (${name}, ${goal}, ${days[0]}, ${days.at(-1)}) returning id`;
  for (const r of rows) {
    const first = String(r.books || "").split(";")[0].trim();
    const [p] = first ? await sql`select id from products where title ilike ${first} limit 1` : [];
    const text = [r.format ? `${r.format}: ${r.idea}` : r.idea, r.books ? `Books: ${r.books}` : ""].filter(Boolean).join("\n");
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
  await once("migration:shelf-2026-12-04", applyShelf);
  await once("migration:english-admin-2026-12-04", translateToEnglish);
  await once("migration:mystery-box-2026-12-05", addMysteryBox);
  await once("migration:shelf-photos-1-2026-12-05", () => addShelf(shelf1, shelf1Existing));
  await once("migration:featured-2026-12-05", applyFeatured);
  await once("migration:shelf-photos-1b-2026-12-05", async () => { await addShelf(shelf1b, {}); await applyFeatured(); });
  await once("migration:featured-firsts-2026-12-05", applyFeatured);
  await once("migration:descriptions-2026-12-07", fillDescriptions);
  // Dec 8 (Marc): the Saga of the Swamp Thing box set is split and sold as single books 1–6.
  await once("migration:swamp-thing-split-2026-12-08", async () => {
    const [box] = await sql`select id, stock, cost_cents from products where isbn = '9781779512567'`;
    if (!box || box.stock < 1) return;
    const per = box.cost_cents ? Math.round(box.cost_cents / 6) : null;
    const byIsbn = { 1: "9781401220839", 2: "9781401225445", 3: "9781401227678" };
    for (let v = 1; v <= 6; v++) {
      const [p] = byIsbn[v] ? await sql`select id from products where isbn = ${byIsbn[v]} and title ilike '%swamp%'` : await sql`select id from products where slug = ${`saga-of-the-swamp-thing-0${v}`}`;
      if (p) await sql`update products set stock = stock + ${box.stock}, author = case when author = '' then 'Alan Moore' else author end, updated_at = now() where id = ${p.id}`;
      else await sql`insert into products (slug, title, author, price_cents, cost_cents, stock, online, kind, lang, supplier_id)
        values (${`saga-of-the-swamp-thing-0${v}`}, ${`Saga of the Swamp Thing 0${v}`}, 'Alan Moore', 1999, ${per}, ${box.stock}, false, 'comic', 'en',
                (select id from suppliers where name ilike 'pinceel%' limit 1))`;
    }
    await sql`update products set stock = 0, online = false, updated_at = now() where id = ${box.id}`;
    console.log("Swamp Thing box set split into books 1–6.");
  });
  // Dec 8: titles already online with a picture and a description count as reviewed.
  await once("migration:reviewed-2026-12-08", () => sql`update products set reviewed = true where online and image_url <> '' and description_en <> ''`);
  // Dec 8: admin built around Pinceel boxes. VAT on sales not confirmed yet → 0 until Izar says otherwise.
  await once("migration:pinceel-admin-2026-12-08", async () => {
    await sql`insert into settings values ('vat_pct', ${sql.json(0)}) on conflict do nothing`;
    await sql`insert into settings values ('fixed_monthly', ${sql.json(73000)}) on conflict do nothing`;
    const [p] = await sql`select id from suppliers where name ilike 'pinceel%'`;
    if (!p) await sql`insert into suppliers (name, email, notes, discount_pct) values ('Pinceel', '', 'Distributor, Leuven (BE). Invoices: 35 % off SP incl., DPD transport.', 35)`;
  });
  // Dec 9: Marc set the monthly fixed costs (rent + bills) to 600 €.
  await once("migration:fixed-600-2026-12-09", async () => {
    await sql`insert into settings values ('fixed_monthly', ${sql.json(60000)}) on conflict (key) do update set value = excluded.value`;
  });
  // Dec 9: the Christmas mystery box becomes the "Surprise gift" envelope (same product and URL).
  await once("migration:surprise-gift-2026-12-09", async () => {
    await sql`update products set title = 'Surprise gift', image_url = '/img/surprise-gift-envelope.jpg', description_sl = ${BOX_SL}, description_en = ${BOX_EN}, updated_at = now() where slug = 'skrivnostna-skatla-bozic'`;
  });
  await once("migration:campaign-bozic-2026-v3", () => replaceCampaignPosts("Christmas 2026 (Božič)", "bozic-2026-v2.json"));
  await linkCovers();
  await once("migration:team-picks-2026-12-05", async () => {
    await sql`update products set description_sl = ${BOX_SL}, description_en = ${BOX_EN} where slug = 'skrivnostna-skatla-bozic'`;
  });
  await once("migration:campaign-bozic-2026", () => importCampaign("Christmas 2026 (Božič)", "Sell what is on the shelf as Christmas gifts (4–31 Dec).", "bozic-2026.json"));
  await once("migration:campaign-bozic-2026-v2", () => replaceCampaignPosts("Christmas 2026 (Božič)", "bozic-2026-v2.json"));
  await selfHostCovers();
  await backfillIsbns();
  await once("migration:isbns-weights-2026-12-10", applyIsbnsAndWeights);
  // Marc 2026-12-10: everything in English from before the invoices was also bought from Pinceel (35 % off SP incl.),
  // so its estimated cost uses Pinceel's discount instead of the generic 30 %.
  await once("migration:english-stock-is-pinceel-2026-12-10", async () => {
    const [pin] = await sql`select id from suppliers where name = 'Pinceel' limit 1`;
    if (!pin) return;
    const r = await sql`update products set supplier_id = ${pin.id}
      where supplier_id in (select id from suppliers where name ilike 'Imports%' or name ilike 'Uvoz%') and cost_cents is null`;
    console.log(`Moved ${r.count} English titles to Pinceel.`);
  });
  // Orders now record whether their copies were taken off the shelf (so undo / cancel puts them back exactly once).
  await once("migration:orders-stock-taken-2026-12-11", async () => {
    await sql`update orders set stock_taken = status not in ('cancelled', 'pending_payment')`;
  });
  await sql`alter table products add column if not exists publisher text not null default ''`;
  await sql`alter table products add column if not exists house boolean not null default false`;
  // Marc 2026-12-16: items too heavy to post (the stone Pinocchio relief): bought online, picked up in the shop only.
  await sql`alter table products add column if not exists pickup_only boolean not null default false`;
  // Marc 2026-12-16: the starred event is shown big on the home page (one at a time).
  await sql`alter table events add column if not exists highlighted boolean not null default false`;
  await sql`alter table orders add column if not exists ready_mailed_at timestamptz`;
  // The reminder list (17 Dec 2026) was replaced the same day by Missing + the weekly check (Marc).
  await sql`drop table if exists pinceel_watch`;
  await once("migration:recount-2026-12-11", applyRecount);
  await once("migration:prices-2026-12-11", applyPrices20261211);
  await once("migration:price-fixes-2026-12-11a", () => applyPriceFixes(PRICE_FIXES_2026_12_11));
  await once("migration:price-fixes-2026-12-11b", () => applyPriceFixes(PRICE_FIXES_2026_12_11B));
  await once("migration:price-fixes-2026-12-11c", () => applyPriceFixes(PRICE_FIXES_2026_12_11C));
  // Marc 2026-12-11 20:52: the remaining older English titles keep their current price, no longer "to confirm".
  await once("migration:price-confirm-rest-2026-12-11", async () => {
    const r = await sql`update products set price_tbc = false, updated_at = now() where price_tbc and price_cents > 0 and slug in ${sql(["brian-k-vaughan-saga-vol-2", "brian-k-vaughan-saga-vol-4", "brian-k-vaughan-saga-vol-5", "brian-k-vaughan-saga-vol-6", "chip-zdarsky-kaptara-vol-1-fear-not-tiny-alien", "dave-cooper-ripple-a-predilection-for-tina", "dave-maass-death-strikes-the-emperor-of-atlantis", "howard-chaykin-black-kiss-omnibus", "igort-5-is-the-perfect-number", "jess-fink-chester-5000", "joe-casey-sex-vol-3-broken-toys", "loris-lora-eventually-everything-connects", "riad-sattouf-esther-s-notebooks", "rita-furstenau-old-songs-new-songs", "robert-crumb-r-crumb-sketchbook-vol-6", "simon-spurrier-coda-vol-2", "taiyo-matsumoto-tokyo-these-days-vol-1", "vaughn-bode-vaughn-bode-s-complete-deadbone-erotica", "will-eisner-dc-the-spirit-book-four", "williams-golden-rage-vol-1", "wim-de-bie-intro-colonel-baxter-s-dutch-safari", "winshluss-pinocchio", "zeina-abirached-a-game-for-swallows-expanded-edition"])}`;
    console.log(`Confirmed ${r.count} older prices.`);
  });
  await once("migration:info-2026-12-11a", () => applyInfo(INFO_A));
  await once("migration:info-2026-12-11b", () => applyInfo(INFO_B));
  await once("migration:info-2026-12-11c", () => applyInfo(INFO_C));
  await once("migration:info-2026-12-11d", () => applyInfo(INFO_D));
  await once("migration:info-2026-12-11e", () => applyInfo(INFO_E));
  await once("migration:info-2026-12-11f", () => applyInfo(INFO_F));
  await once("migration:info-2026-12-11g", () => applyInfo(INFO_G));
  await once("migration:info-2026-12-11h", () => applyInfo(INFO_H));
  await once("migration:info-2026-12-11i", () => applyInfo(INFO_I));
  // Marc 2026-12-11: a rare, out-of-print book costs what it cost when new, not a share of today's collector price.
  // Machine Sabbath: list price 17.99 USD when new (2013) -> 18 EUR by our rule; Pinceel's 35 % off -> 11.70 EUR.
  await once("migration:rare-cost-2026-12-11", async () => {
    await sql`update products set cost_cents = 1170 where slug = 'ashley-wood-the-paintings-of-machine-sabbath' and cost_cents is null`;
  });
  await once("migration:sat-lunch-2026-12-12", async () => {
    // Marc, 12 Dec: Saturdays 10–13 and 14–18 (lunch break 13–14).
    await sql`update hours set is_open = true, opens = '10:00', closes = '18:00', break_from = '13:00', break_to = '14:00' where dow = 5`;
    console.log("Saturday hours: 10:00–13:00, 14:00–18:00.");
  });
  // Marc 2026-12-12: titles without an invoice get an estimated cost from Pinceel's European price, not from our own
  // (often rounded-up) price. Hidden from the admin; once an invoice sets cost_cents the estimate stops counting.
  await once("migration:cost-est-2026-12-12", async () => {
    let n = 0;
    for (const c of COST_EST_2026_12_12) n += (await sql`update products set cost_est_cents = ${c.est} where isbn = ${c.isbn}`).count;
    console.log(`Estimated cost set on ${n} titles.`);
  });
  // Marc 2026-12-12: two people he signed up by hand, both Slovenian, no events. Nobody is emailed now.
  await once("migration:subs-hand-2026-12-12", async () => {
    for (const [email, comics, kids] of [["matjaz.sagadin2@gmail.com", true, false], ["spela.anzin@gmail.com", false, true]]) {
      await sql`insert into subscribers (email, lang, comics, events, kids) values (${email}, 'sl', ${comics}, false, ${kids})
        on conflict (email) do update set lang = 'sl', comics = ${comics}, events = false, kids = ${kids}`;
    }
    console.log("Added 2 newsletter subscribers by hand.");
  });
  // Marc 2026-12-15: a customer from the shop, Slovenian, kids' newsletter only. Nobody is emailed now.
  await once("migration:subs-hand-2026-12-15", async () => {
    await sql`insert into subscribers (email, lang, comics, events, kids) values ('andreja.ravne@gmail.com', 'sl', false, false, true)
      on conflict (email) do update set lang = 'sl', kids = true`;
    console.log("Added 1 newsletter subscriber by hand (kids).");
  });
  // Marc 2026-12-16: one more, Slovenian, kids' newsletter only. Nobody is emailed now.
  await once("migration:subs-hand-2026-12-16", async () => {
    await sql`insert into subscribers (email, lang, comics, events, kids) values ('jaka.strel@gmail.com', 'sl', false, false, true)
      on conflict (email) do update set lang = 'sl', kids = true`;
    console.log("Added 1 newsletter subscriber by hand (kids).");
  });
  // Marc 2026-12-19: shop customer, Slovenian kids' newsletter only. Nobody is emailed.
  await once("migration:subs-hand-2026-12-19", async () => {
    await sql`insert into subscribers (email, lang, comics, events, kids) values ('mojca.malezic@gmail.com', 'sl', false, false, true)
      on conflict (email) do update set lang = 'sl', kids = true`;
    console.log("Added 1 newsletter subscriber by hand (kids).");
  });
  // Marc 2026-12-22: Slovenian kids' newsletter only. Nobody is emailed.
  await once("migration:subs-hand-2026-12-22", async () => {
    await sql`insert into subscribers (email, lang, comics, events, kids) values ('sa.shortcut20@gmail.com', 'sl', false, false, true)
      on conflict (email) do update set lang = 'sl', kids = true`;
    console.log("Added 1 newsletter subscriber by hand (kids).");
  });
  // Marc 2026-12-14: order #444 from the old Ecwid shop (1 Dec 2026), paid by card there, to pick up at Poljanska.
  // Entered as a paid web order waiting for pickup, and its copy is taken off the shelf. Nobody is emailed.
  await once("migration:ecwid-order-444-2026-12-14", async () => {
    const [p] = await sql`select id, title from products where slug = 'karolina-umetnina-nec-nouga-kku-ne'`;
    const [o] = await sql`insert into orders (created_at, name, email, lang, shipping, note, payment, status, total_cents, channel)
      values ('2026-12-01T12:00:00+01:00', 'Bor Brecelj', 'bor.brecelj@gmail.com', 'sl', 'pickup',
        'Old shop (Ecwid) order #444 of 1 Dec 2026, paid by card there. Pickup at Poljanska.', 'stripe', 'paid', 1900, 'web') returning id`;
    await sql`insert into order_items (order_id, product_id, title, qty, price_cents)
      values (${o.id}, ${p?.id ?? null}, ${p?.title ?? "Karolina Umetnina 2: NEČ NOUGA (Kku ne?)"}, 1, 1900)`;
    if (p) {
      const [r] = await sql`update products set stock = stock - 1, updated_at = now() where id = ${p.id} and stock >= 1 returning stock`;
      await sql`update orders set stock_taken = ${!!r}, short = ${r ? "" : p.title} where id = ${o.id}`;
    }
    console.log(`Added old shop order #444 as order ${o.id}.`);
  });
  // Marc 2026-12-16: JOJ! cost us nothing, so every copy sold is 100 % profit (cost 0, no estimate).
  await once("migration:joj-free-2026-12-16", async () => {
    const r = await sql`update products set cost_cents = 0, cost_est_cents = null, updated_at = now() where title ilike 'JOJ!%' returning title`;
    console.log(`Cost set to 0 for: ${r.map(x => x.title).join(", ") || "nothing"}.`);
  });
  await once("migration:pinceel-prices-2026-12-16", async () => {
    // Marc 16 Dec: after comparing with Pinceel, these get a new price; everything else stays as it was.
    const set = [
      ["The Butchery", 2500],
      ["Life of Che", 2500],
      ["Colonel Baxter's Dutch Safari", 2000],
      ["Pittsburgh", 3000],
      ["The Life and Death of Fritz the Cat", 2500],
      ["The Calvin and Hobbes Portable Compendium, Books 3%", 2500],
      ["The Eternaut", 5000],
    ];
    for (const [t, c] of set) {
      const r = await sql`update products set price_cents = ${c}, updated_at = now() where title ilike ${t} returning title`;
      console.log(`Price ${c / 100} € for: ${r.map(x => x.title).join(", ") || "nothing (" + t + ")"}.`);
    }
  });
  await once("migration:pinceel-prices-undo-2026-12-16", async () => {
    // Marc 16 Dec: only his seven new prices change; every other comic that had been lowered to Pinceel's price goes back to what it was.
    // [isbn, Pinceel price it was lowered to, price it goes back to]. Only touched if it still has the Pinceel price.
    const byIsbn = [["9781683965527", 3499, 4900], ["9781779512567", 12000, 13300], ["9781606998502", 4999, 5000], ["9781681377865", 2995, 3000], ["9781683964476", 1999, 2500], ["9781683965220", 1999, 2500], ["9789061695325", 1790, 2000], ["9781401294052", 1799, 2500], ["9782492646195", 3500, 4200], ["9781506706672", 2999, 3600], ["9781524888046", 2199, 2500], ["9798875001383", 1999, 2500], ["9781770463998", 2495, 3000], ["9781974709939", 999, 1500], ["9781401240837", 3999, 4500], ["9781401248192", 2499, 3000], ["9781421561325", 3500, 4000], ["9781770463646", 1295, 1700], ["9781786751362", 1895, 2200], ["9781632155573", 998, 1300], ["9781684153695", 1499, 1800], ["9781534313330", 1699, 2000], ["9781770461666", 1995, 2200], ["9781770464599", 2295, 2500], ["9781917355216", 1995, 2200], ["9781935429005", 2499, 2700], ["9781935429029", 2499, 2700], ["9781935429043", 2499, 2700], ["9781935429074", 2799, 3000], ["9781606995341", 1899, 2100], ["9781779504333", 1999, 2200], ["9781683960836", 2299, 2500], ["9781595829313", 2499, 2700], ["9781534321281", 1499, 1700], ["9781632158864", 1999, 2200], ["9781534319127", 1699, 1900], ["9781683961086", 2999, 3200], ["9781607067849", 999, 1200], ["9781338740264", 1299, 1500], ["9781401225445", 1999, 2200], ["9781401227678", 1999, 2200], ["9781632156310", 1499, 1700], ["9781683966708", 2999, 3200], ["9781683960652", 1999, 2200], ["9780593316924", 3000, 3200], ["9780593701706", 3400, 3600], ["9781681378466", 3495, 3600], ["9781932234565", 1495, 1600], ["9781932234572", 1495, 1600], ["9781941250570", 2495, 2600], ["9781683969525", 2999, 3100], ["9781506706665", 3499, 3600], ["9781606999417", 4999, 5100], ["9781560977841", 1999, 2100], ["9781606997437", 2999, 3100], ["9781683968818", 2499, 2600], ["9781683969273", 4499, 4600], ["9781401285487", 1999, 2100]];
    for (const [isbn, pin, back] of byIsbn) {
      const r = await sql`update products set price_cents = ${back}, updated_at = now() where isbn = ${isbn} and price_cents in (${pin}, ${back}) returning title`;
      if (!r.length) console.log(`Price left as is for ${isbn}.`);
    }
    const byTitle = [["Hellboy in Hell%", 2999, 3500], ["Paper Girls%", 999, 1500], ["Pyongyang%", 1895, 2200], ["Inappropriate%", 1995, 2200], ["Step Aside, Pops%", 1995, 2200], ["Press Enter to Continue%", 1999, 2200], ["American Born Chinese%", 1800, 2000], ["Hark! A Vagrant%", 1995, 2100]];
    for (const [t, pin, back] of byTitle) await sql`update products set price_cents = ${back}, updated_at = now() where title ilike ${t} and price_cents = ${pin}`;
    console.log("Pinceel prices put back, except Marc's seven.");
  });
  // 17 Dec 2026: a test of "+ Add to Missing" in the Restock search box created this product; nobody asked for it.
  await once("migration:hours-2026-12-19", async () => {
    // Marc, 19 Dec: same hours as Google Maps. Mon–Fri 10–18, Sat 10–14 (no lunch break), Sun closed.
    await sql`update hours set is_open = true, opens = '10:00', closes = '18:00', break_from = '', break_to = '' where dow between 0 and 4`;
    await sql`update hours set is_open = true, opens = '10:00', closes = '14:00', break_from = '', break_to = '' where dow = 5`;
    await sql`update hours set is_open = false, break_from = '', break_to = '' where dow = 6`;
    console.log("Hours: Mon–Fri 10–18, Sat 10–14, Sun closed.");
  });
  await once("migration:remove-test-hilda-2026-12-17", async () => {
    const r = await sql`delete from products where isbn = '9781909263147' and title = 'Hilda 1 Troll' and stock = 0 and online = false
      and created_at > '2026-12-17' and not exists (select 1 from purchase_orders po, jsonb_array_elements(po.lines) l where l->>'product_id' = products.id::text) returning id`;
    console.log("removed test product", r.map(x => x.id));
  });
  await selfHostCovers();
  await coversByIsbn();
  await backfillWeights();
  console.log(`Database already has ${n} products; not seeding.`);
  await sql.end();
  process.exit(0);
}

const sup = {};
await sql`insert into suppliers (name, notes) values (${GARDNERS.name}, ${GARDNERS.notes})`;
for (const s of [
  { key: "own", ...SUPPLIERS_EN["Stripolis – lastna izdaja"] },
  { key: "slo", ...SUPPLIERS_EN["Slovenske založbe"] },
  { key: "imp", ...SUPPLIERS_EN["Uvoz – angleške izdaje"] },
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
await importCampaign("Christmas 2026 (Božič)", "Sell the featured titles on the shelf as Christmas gifts (7–31 Dec).", "bozic-2026-v2.json");
for (const k of ["migration:campaign-bozic-2026", "migration:campaign-bozic-2026-v2", "migration:campaign-bozic-2026-v3"]) await sql`insert into settings values (${k}, 'true') on conflict do nothing`;

// Opening hours (Dec 2026): Mon–Fri 9–15, Saturday 10–18.
const hrs = [[0, true, "09:00", "15:00", "Izar"], [1, true, "09:00", "15:00", "Izar"], [2, true, "09:00", "15:00", "Izar"], [3, true, "09:00", "15:00", "Izar"], [4, true, "09:00", "15:00", "Izar"], [5, true, "10:00", "18:00", "Marc"], [6, false, "10:00", "18:00", ""]];
for (const [dow, open, o, c, staff] of hrs) await sql`insert into hours values (${dow}, ${open}, ${o}, ${c}, ${staff}) on conflict (dow) do nothing`;

const tasks = [
  ["Count the shelves and enter real stock (everything is 1 for now)", "Inventory"],
  ["Enter the real suppliers: email, trade discount, minimum order", "Restock"],
  ["Google Business profile: update hours, add photos and Saturday", "Marketing"],
  ["Photograph the window and shelves for Instagram", "Marketing"],
  ["Create a Stripe account and add the keys so online payment works", "Website"],
  ["Point striparnastripolis.com to the new site", "Website"],
  ["Shut down the old Ecwid shop once the new one works", "Website"],
];
for (const [t, a] of [...tasks, ...NEW_TASKS]) await sql`insert into tasks (text, area) values (${t}, ${a})`;

await sql`insert into settings values ('announcement', ${sql.json({ sl: "Novo: odprto tudi ob sobotah, 10–18.", en: "New: we're open on Saturdays too, 10–18." })}) on conflict do nothing`;
console.log("Hours, suppliers, tasks and announcement loaded.");
await applyShelf();
await addMysteryBox();
await addShelf(shelf1, shelf1Existing);
await addShelf(shelf1b, {});
await applyFeatured();
await fillDescriptions();
await linkCovers();
for (const k of ["migration:hours-2026-12", "migration:gardners-2026-12", "migration:shelf-2026-12-04", "migration:english-admin-2026-12-04", "migration:mystery-box-2026-12-05", "migration:team-picks-2026-12-05", "migration:shelf-photos-1-2026-12-05", "migration:featured-2026-12-05", "migration:shelf-photos-1b-2026-12-05", "migration:featured-firsts-2026-12-05", "migration:descriptions-2026-12-07"]) await sql`insert into settings values (${k}, 'true') on conflict do nothing`;
await sql.end();
