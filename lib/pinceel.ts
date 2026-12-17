/**
 * Is a title on the shelf at Pinceel right now? (Marc, 16 Dec 2026: we only order what Pinceel has in stock,
 * anything else takes too long.) Read from Pinceel's public search, no login, no AI.
 * "LEVERBAAR OP STOCK" = in stock; "LEVERBAAR NIET OP STOCK" = can be ordered but not in stock; "TE VERSCHIJNEN" = forthcoming.
 *
 * Searching by ISBN alone is not enough (Marc, 17 Dec 2026):
 *  - Pinceel often carries another edition of the same book under another ISBN (our Swamp Thing 5 and 6 are the hardcovers,
 *    Pinceel has the paperbacks), so an ISBN that isn't there is looked up again by title and author.
 *  - An ISBN in our stock list can be a different book at Pinceel (our "Swamp Thing 4" ISBN is "A Murder of Crows", not
 *    Alan Moore's Book Four). So a hit is checked against our title, volume number and author, and when Pinceel lists no
 *    author for it, the title search decides.
 */
export type PinceelState = "stock" | "nostock" | "absent" | "error";
export type PinceelHit = {
  state: PinceelState; price_cents: number | null; label: string;
  isbn?: string; title?: string;          // the book at Pinceel that was matched
  via?: "isbn" | "title";                 // "title": found as another edition (another ISBN)
  other?: string;                         // our ISBN is this other book at Pinceel
};
export type Want = { isbn: string; title: string; author: string };
export type Entry = { title: string; author: string; isbn: string; label: string; price_cents: number };

const UA = { "user-agent": "StripolisShop/1.0 (comic shop)" };

/** One search on pinceel.be, every result as {title, author, isbn, label, price}. */
export async function pinceelSearch(q: string): Promise<Entry[] | null> {
  try {
    const r = await fetch(`https://www.pinceel.be/search3.php?lang=nl&q=${encodeURIComponent(q).replace(/%20/g, "+")}`, {
      headers: UA, signal: AbortSignal.timeout(12000), cache: "no-store",
    });
    if (!r.ok) return null;
    const html = Buffer.from(await r.arrayBuffer()).toString("latin1");
    const clean = (x: string) => x.replace(/&euro;/g, "€").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
      .replace(/&#0?39;|\\'/g, "'").replace(/\s+/g, " ").trim();
    // One block per book: <a href='index.php?task=info&lang=nl&id=ISBN' style='…'>TITLE</a> … publisher … Auteur : <a …p=NAME> … ISBN : … LEVERBAAR OP STOCK … € 19.99
    const out: Entry[] = [];
    for (const block of html.split(/<a href='index\.php\?task=info&lang=nl&id=\d+' style=/).slice(1)) {
      const title = clean(block.match(/^'[^']*'>([^<]*)<\/a>/)?.[1] || "");
      const author = [...block.matchAll(/task=author&lang=nl&p=([^"']*)/g)].map(m => clean(m[1])).filter(a => a && a !== "()").join(" - ");
      const m = clean(block).match(/ISBN : (\d+)\s+(.*?)€\s*([\d.]+)/);
      if (title && m) out.push({ title, author, isbn: m[1], label: m[2].trim(), price_cents: Math.round(parseFloat(m[3]) * 100) });
    }
    return out;
  } catch {
    return null;
  }
}

const WORDNUM: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" };
const STOP = new Set(["the", "a", "an", "of", "and", "vol", "volume", "book", "books", "part", "tome", "edition", "ed", "tp", "hc", "gn", "sc", "tpb", "uk", "us", "new", "printing", "de", "het", "een"]);
// Another format of the same series is another book (more or other stories inside): never taken for ours unless our title says so too.
const FORMAT = ["deluxe", "absolute", "omnibus", "gallery", "artist", "artists", "compendium", "box", "set", "facsimile", "compact", "library", "metrobook", "complete", "collection", "treasury"];
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['\u2019]/g, "").replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map(w => WORDNUM[w] ?? (/^\d+$/.test(w) ? String(Number(w)) : w));
const numbers = (ws: string[]) => [...new Set(ws.filter(w => /^\d{1,3}$/.test(w)))].sort();
const words = (ws: string[]) => ws.filter(w => !/^\d+$/.test(w) && !STOP.has(w));
const surnames = (author: string) => author.replace(/\(.*?\)/g, " ").split(/[,;&]| - | and /i).map(a => norm(a).filter(w => w.length > 2).pop() || "").filter(Boolean);
export const stateOf = (label: string): PinceelState => /NIET OP STOCK/i.test(label) ? "nostock" : /OP STOCK/i.test(label) ? "stock" : "nostock";
const sameAuthor = (want: Want, e: Entry) => { const t = norm(e.author).join(" "); return surnames(want.author).some(s => t.includes(s)); };

/** Found by title: is this Pinceel entry our book (maybe another edition)? null = no; else a score, higher is closer. */
function fit(want: Want, e: Entry): number | null {
  if (!e.author || (want.author && !sameAuthor(want, e))) return null;   // the author must be there and be ours
  const [mainT, ...rest] = want.title.replace(/\(.*?\)/g, " ").split(":");
  const main = norm(mainT), sub = words(norm(rest.join(" ")));
  const all = norm(want.title.replace(/[()]/g, " "));
  const theirs = norm(e.title.replace(/\(.*?\)/g, " "));
  const has = new Set(theirs);
  if (words(main).some(w => !has.has(w))) return null;                    // every word of our main title is there
  if (numbers(all).join() !== numbers(theirs).join()) return null;        // same volume number, and no other number
  if (FORMAT.some(w => has.has(w) && !all.includes(w))) return null;      // not a deluxe/absolute/omnibus/box… of it
  const subHit = sub.filter(w => has.has(w)).length;
  if (sub.length && subHit * 2 < sub.length) return null;                 // our subtitle is mostly there too
  return 10 + subHit - Math.max(0, words(theirs).length - words(all).length) * 0.5;
}

/** Look one book up: by ISBN first, then by title and author when the ISBN isn't there or isn't clearly our book. */
export async function pinceelFind(want: Want, cache = new Map<string, Promise<Entry[] | null>>()): Promise<PinceelHit> {
  const look = (q: string) => { if (!cache.has(q)) cache.set(q, pinceelSearch(q)); return cache.get(q)!; };
  const hit = (e: Entry, via: "isbn" | "title", other?: string): PinceelHit =>
    ({ state: stateOf(e.label), price_cents: e.price_cents, label: e.label, isbn: e.isbn, title: e.title, via, other });
  let byIsbn: Entry | undefined;
  if (/^\d{13}$/.test(want.isbn)) {
    const res = await look(want.isbn);
    if (res === null) return { state: "error", price_cents: null, label: "" };
    byIsbn = res.find(e => e.isbn === want.isbn);
    // Same ISBN: it's ours. Pinceel's author names are not always right (or are garbled), so only when both the author
    // and the title differ is it another book; and when Pinceel names no author, the title search below gets a say.
    if (byIsbn && byIsbn.author) {
      const titleOk = words(norm(want.title.replace(/\(.*?\)/g, " ").split(":")[0])).every(w => norm(byIsbn!.title).includes(w));
      if (titleOk || !want.author || sameAuthor(want, byIsbn)) return hit(byIsbn, "isbn");
    }
  }
  // By title: our main title without volume words; volume number, format and author are checked in fit().
  const q = norm(want.title.replace(/\(.*?\)/g, " ").split(":")[0]).filter(w => !/^\d+$/.test(w) && !STOP.has(w)).join(" ");
  const res = q.length >= 3 ? await look(q) : [];
  const best = (res || [])
    .filter(e => /^97[89]\d{10}$/.test(e.isbn))
    .map(e => ({ e, f: fit(want, e) })).filter(x => x.f !== null)
    .sort((x, y) => (y.f! - x.f!) || (Number(stateOf(y.e.label) === "stock") - Number(stateOf(x.e.label) === "stock")))[0]?.e;
  if (byIsbn && !byIsbn.author) {
    // Pinceel names no author for our ISBN: if the title search finds our book under another ISBN, our ISBN is another book there.
    return best && best.isbn !== byIsbn.isbn ? hit(best, "title", byIsbn.title) : hit(byIsbn, "isbn");
  }
  if (best) return hit(best, best.isbn === want.isbn ? "isbn" : "title", byIsbn?.title);
  return { state: "absent", price_cents: null, label: "", other: byIsbn?.title };
}

/** Look many books up, a few at a time so Pinceel's server isn't hammered. Keyed by our ISBN. */
export async function pinceelFindAll(wants: Want[], at = 8) {
  const out = new Map<string, PinceelHit>();
  const cache = new Map<string, Promise<Entry[] | null>>();
  const queue = [...wants];
  await Promise.all(Array.from({ length: at }, async () => {
    for (let w = queue.shift(); w; w = queue.shift()) out.set(w.isbn, await pinceelFind(w, cache));
  }));
  return out;
}
