// Copy our own covers (product_images in the database) to static files in public/covers/p, so the website serves
// them from Vercel and not from Neon (Marc, 13 Dec 2026: Neon's monthly network transfer ran out).
// Run it now and then (npm run covers:export): it only downloads covers that are new or changed since last time,
// then commit public/covers/p and lib/covers.json. Until a new cover is exported it is still served from the database.
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";
import sharp from "sharp";

const dir = path.join(process.cwd(), "public/covers/p");
const manifestFile = path.join(process.cwd(), "lib/covers.json");
fs.mkdirSync(dir, { recursive: true });
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, "utf8")) : {};
const sql = postgres(process.env.DATABASE_URL, { connect_timeout: 15 });

// Which version of each cover the website asks for: /img/p/<id>?v=<version>
const rows = await sql`select id, substring(image_url from 'v=([0-9]+)') as v from products where image_url like '/img/p/%'`;
const wanted = rows.filter(r => r.v && !manifest[`${r.id}-${r.v}`]);
console.log(`${rows.length} own covers, ${wanted.length} to export`);

for (const r of wanted) {
  const [img] = await sql`select mime, data from product_images where product_id = ${r.id}`;
  if (!img) { console.log(`  ${r.id}: no picture in the database`); continue; }
  const ext = img.mime === "image/png" ? "png" : img.mime === "image/webp" ? "webp" : "jpg";
  const name = `${r.id}-${r.v}`;
  fs.writeFileSync(path.join(dir, `${name}.${ext}`), img.data);
  // The smaller copy for cards and lists, as the old ?w=400 did.
  fs.writeFileSync(path.join(dir, `${name}.w400.jpg`), await sharp(img.data).resize({ width: 400, withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toBuffer());
  // Older versions of the same cover are no longer used.
  for (const k of Object.keys(manifest)) if (k.startsWith(`${r.id}-`)) {
    for (const f of [manifest[k], manifest[k].replace(/\.[a-z]+$/, ".w400.jpg")]) fs.rmSync(path.join(process.cwd(), "public", f), { force: true });
    delete manifest[k];
  }
  manifest[`${r.id}-${r.v}`] = `/covers/p/${name}.${ext}`;
  console.log(`  ${r.id}: ${(img.data.length / 1024).toFixed(0)} kB`);
}
fs.writeFileSync(manifestFile, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 0) + "\n");
await sql.end();
console.log(`manifest: ${Object.keys(manifest).length} covers`);
