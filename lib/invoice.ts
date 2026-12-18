import { extractText, getDocumentProxy } from "unpdf";

export type InvoiceLine = { isbn: string; title: string; qty: number; sp_cents: number; disc_pct: number; net_cents: number; order: string };
export type Invoice = {
  supplier: string; doc_no: string; date: string | null; due: string | null;
  lines: InvoiceLine[]; transport_cents: number; total_cents: number; copies: number; warnings: string[];
};

const cents = (s: string) => Math.round(Number(s.replace(/\./g, "").replace(",", ".")) * 100);
const iso = (dmy: string) => { const [d, m, y] = dmy.split("/"); return `${y}-${m}-${d}`; };

export async function pdfText(buf: ArrayBuffer | Uint8Array) {
  const pdf = await getDocumentProxy(buf instanceof Uint8Array ? buf : new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

/** Pinceel (BE) invoice: "ISBN TITLE QTY SP% DISC NET VAT" lines, grouped under "Order N van dd/mm/yyyy". */
export function parsePinceel(text: string): Invoice | null {
  if (!/Pinceel|Totaal aantal|SP incl\./i.test(text)) return null;
  const head = text.match(/(\d{2}\/\d{2}\/\d{4})\s+(\d{2}\/\d{2}\/\d{4})\s+(\d{4,})/);
  const lines: InvoiceLine[] = [];
  let order = "", transport = 0, extraQty = 0;
  for (const raw of text.split("\n")) {
    const l = raw.trim();
    const o = l.match(/^Order (\d+) van (\d{2}\/\d{2}\/\d{4})/);
    if (o) { order = `${o[1]} (${o[2]})`; continue; }
    const m = l.match(/^(\d{13})\s+(.+?)\s+(\d+)\s+(\d[\d.]*,\d{2})\s+(\d{1,2})\s+(\d[\d.]*,\d{2})\s+\d+$/);
    if (m) { lines.push({ isbn: m[1], title: m[2].trim(), qty: Number(m[3]), sp_cents: cents(m[4]), disc_pct: Number(m[5]), net_cents: cents(m[6]), order }); continue; }
    const t = l.match(/transport.*?\s(\d+)\s+(\d[\d.]*,\d{2})\s+(\d[\d.]*,\d{2})\s+\d+$/i);
    if (t) { transport += cents(t[3]); extraQty += Number(t[1]); }
  }
  const total = text.match(/To be paid\s+EUR\s+(\d[\d.]*,\d{2})/i);
  const count = text.match(/Totaal aantal:\s*(\d+)/i);
  const inv: Invoice = {
    supplier: "Pinceel", doc_no: head?.[3] ?? "", date: head ? iso(head[1]) : null, due: head ? iso(head[2]) : null,
    lines, transport_cents: transport, total_cents: total ? cents(total[1]) : 0, copies: lines.reduce((a, x) => a + x.qty, 0), warnings: [],
  };
  // Sanity checks so a misread never goes unnoticed.
  const sum = lines.reduce((a, x) => a + x.net_cents, 0) + transport;
  if (inv.total_cents && Math.abs(sum - inv.total_cents) > 2) inv.warnings.push(`lines ${sum / 100} ≠ total ${inv.total_cents / 100}`);
  if (count && Number(count[1]) !== inv.copies + extraQty) inv.warnings.push(`copies ${inv.copies} ≠ ${count[1]}`);
  return lines.length ? inv : null;
}


/** Cost of one copy = its line net / qty + its share of transport (by value). */
export function withUnitCost<T extends InvoiceLine>(lines: T[], transport: number) {
  const sum = lines.reduce((a, l) => a + l.net_cents, 0) || 1;
  return lines.map(l => ({ ...l, unit_cost: Math.round((l.net_cents + transport * l.net_cents / sum) / l.qty) }));
}


const UA = { "user-agent": "StripolisShop/1.0 (comic shop)" };
const BROWSER_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const isbn10 = (i13: string) => {
  if (/^\d{9}[\dX]$/i.test(i13)) return i13.toUpperCase();
  if (!/^978\d{10}$/.test(i13)) return "";
  const b = i13.slice(3, 12);
  const c = (11 - ([...b].reduce((s, d, k) => s + Number(d) * (10 - k), 0) % 11)) % 11;
  return b + (c === 10 ? "X" : String(c));
};
/** A real picture (not Amazon's 43-byte GIF, a 1×1 placeholder or an error page)? Returns the bytes. */
async function getImage(url: string, min = 6000): Promise<{ buf: Buffer; mime: string } | null> {
  try {
    // Browser-like headers: some publisher sites / CDNs refuse requests that don't look like a browser.
    const r = await fetch(url, { headers: { "user-agent": BROWSER_UA, accept: "image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8", referer: new URL(url).origin + "/" }, redirect: "follow", signal: AbortSignal.timeout(10_000) });
    const mime = (r.headers.get("content-type") || "").split(";")[0];
    if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(mime)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length >= min ? { buf, mime } : null;
  } catch { return null; }
}
const words = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(w => w.length > 2 && !["the", "and", "vol", "volume"].includes(w));
const NUMW: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
/** Volume-like numbers in a title ("Vol. 07", "Book Two", "Saga 8"), years left out. */
const titleNums = (x: string) => new Set((x.toLowerCase().match(/\b(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g) || []).map(w => NUMW[w] ?? Number(w)));
/** Same volume? If we name a number, the other title must name the same one (or none). */
const sameNumber = (want: string, got: string) => {
  const a = titleNums(want), b = titleNums(got);
  return !a.size || !b.size || [...a].some(n => b.has(n));
};
/** A search hit counts only if it shares the title's words, the same volume number, AND the writer's surname.
 *  Without a writer we can't tell "Saga" from "Saga of Tanya the Evil": a title-only hit is never trusted. */
const sameBook = (want: { title: string; author: string }, title = "", authors: string[] = []) => {
  const a = words(want.title.replace(/\(.*?\)/g, "")), b = new Set(words(title));
  if (!a.length || a.filter(w => b.has(w)).length < Math.ceil(a.length * 0.7)) return false;
  if (!sameNumber(want.title, title)) return false;
  const surname = words(want.author.split(",")[0]).pop();
  return !!surname && authors.some(x => words(x).includes(surname));
};
type GBook = { id: string; saleInfo?: { listPrice?: { amount?: number; currencyCode?: string }; retailPrice?: { amount?: number; currencyCode?: string } }; volumeInfo: { title?: string; authors?: string[]; description?: string; pageCount?: number; industryIdentifiers?: { type: string; identifier: string }[]; imageLinks?: Record<string, string> } };
let gbBlockedUntil = 0; // without a key Google Books often answers 429: then leave it alone for 10 minutes
/** Google Books: by ISBN, or by title + author. Works without a key; GOOGLE_BOOKS_KEY raises the quota. */
export async function googleBook(p: { isbn: string; title: string; author: string }): Promise<GBook | null> {
  const key = process.env.GOOGLE_BOOKS_KEY ? `&key=${process.env.GOOGLE_BOOKS_KEY}` : "";
  const ask = async (q: string) => {
    if (!key && Date.now() < gbBlockedUntil) return [];
    try {
      const r = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5${key}`, { headers: UA, signal: AbortSignal.timeout(8000) });
      if (!r.ok) { if (r.status === 429) gbBlockedUntil = Date.now() + 10 * 60_000; console.warn("google books", r.status); return []; }
      return ((await r.json()).items || []) as GBook[];
    } catch { return []; }
  };
  if (/^\d{10,13}$/.test(p.isbn)) {
    const hit = (await ask(`isbn:${p.isbn}`))[0];
    if (hit) return hit;
  }
  const title = p.title.replace(/\(.*?\)/g, "").trim().slice(0, 120);
  const writer = p.author.split(",")[0].trim();
  const items = await ask(`intitle:${title}${writer ? ` inauthor:${writer}` : ""}`);
  return items.find(b => sameBook(p, b.volumeInfo.title, b.volumeInfo.authors)) || null;
}
const gCover = (b: GBook | null) => {
  if (!b?.volumeInfo.imageLinks) return null;
  return `https://books.google.com/books/content?id=${b.id}&printsec=frontcover&img=1&zoom=1`;
};

/** The cover, trying several sources in order; only a real image counts. Returns the URL it came from and the bytes. */
export async function findCoverImage(p: { isbn: string; title: string; author: string }): Promise<{ url: string; buf: Buffer; mime: string } | null> {
  const isbn = p.isbn.replace(/[^0-9X]/gi, "");
  const tries: string[] = [];
  if (/^\d{9}[\dX]$|^\d{13}$/i.test(isbn)) {
    const i10 = isbn10(isbn);
    tries.push(`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`);
    if (i10) tries.push(`https://images-na.ssl-images-amazon.com/images/P/${i10}.01._SCRMZZZZZZZ_.jpg`, `https://images-na.ssl-images-amazon.com/images/P/${i10}.01._SCLZZZZZZZ_.jpg`);
    if (isbn.length === 13) tries.push(`https://pictures.abebooks.com/isbn/${isbn}-us-300.jpg`);
  }
  for (const url of tries) { const img = await getImage(url); if (img) return { url, ...img }; }
  const g = gCover(await googleBook({ ...p, isbn }));
  if (g) { const img = await getImage(g, 3000); if (img) return { url: g, ...img }; }
  try {
    const q = new URLSearchParams({ title: p.title.replace(/[,:(].*$/, "").trim().slice(0, 120), limit: "10", fields: "cover_i,title,author_name" });
    const writer = p.author.split(",")[0].trim();
    if (writer) q.set("author", writer);
    const r = await fetch(`https://openlibrary.org/search.json?${q}`, { headers: UA, signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const hit = ((await r.json()).docs || []).find((d: { cover_i?: number; title?: string; author_name?: string[] }) => d.cover_i && sameBook(p, d.title, d.author_name));
      if (hit) { const url = `https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg`; const img = await getImage(url); if (img) return { url, ...img }; }
    }
  } catch { /* offline */ }
  return null;
}
export async function findCover(p: { isbn: string; title: string; author: string }) { return (await findCoverImage(p))?.url ?? null; }


/** "Mike Mignola, Mike Mignola" → "Mike Mignola". */
export const uniqAuthors = (list: string[]) => [...new Map(list.map(a => a.trim()).filter(Boolean).map(a => [a.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), a])).values()];
/** Download a cover found on the web (to keep our own copy). */
export async function fetchImage(url: string) { return url ? await getImage(url, 4000) : null; }
export async function checkImage(url: string) { return url ? !!(await getImage(url, 4000)) : false; }

/** Open Library search by title + author: ISBN, pages, cover of the matching book. */
export async function olBook(p: { title: string; author: string }) {
  try {
    const q = new URLSearchParams({ title: p.title.replace(/[:(].*$/, "").trim().slice(0, 120), limit: "10", fields: "title,author_name,isbn,number_of_pages_median,cover_i" });
    const writer = p.author.split(",")[0].trim();
    if (writer) q.set("author", writer);
    const r = await fetch(`https://openlibrary.org/search.json?${q}`, { headers: UA, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    type D = { title?: string; author_name?: string[]; isbn?: string[]; number_of_pages_median?: number; cover_i?: number };
    const docs = ((await r.json()).docs || []) as D[];
    const d = docs.find(x => sameBook(p, x.title, x.author_name));
    if (!d) return null;
    const isbns = d.isbn || [];
    return {
      title: d.title || "", authors: d.author_name || [], pages: d.number_of_pages_median || 0, cover_i: d.cover_i,
      isbn: isbns.find(x => /^978\d{10}$/.test(x)) || isbns.find(x => /^\d{13}$/.test(x)) || isbns[0] || "",
    };
  } catch { return null; }
}
const to13 = (i: string) => {
  i = i.replace(/[^0-9X]/gi, "");
  if (/^97[89]\d{10}$/.test(i)) return i;
  if (!/^\d{9}[\dX]$/i.test(i)) return "";
  const b = "978" + i.slice(0, 9);
  const s = [...b].reduce((t, d, k) => t + Number(d) * (k % 2 ? 3 : 1), 0);
  return b + ((10 - (s % 10)) % 10);
};
const OL_LANG: Record<string, [string, RegExp]> = { en: ["eng", /^978[01]/], sl: ["slv", /^978961/], fr: ["fre", /^9782/], de: ["ger", /^9783/], es: ["spa", /^97884/], it: ["ita", /^97888/] };
const NUM_WORD = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export type OlEdition = { isbn: string; pages: number; year: number; publisher: string; name: string; cover: number };
/** Open Library: all editions of the work, then the one that fits the format.
 *  complete → most pages (the whole story), then newest; issue → a thin one; volume N / box set → by title; default → newest with known pages. */
export async function olEdition(p: { title: string; author: string; lang: string; format?: string; volume?: number }): Promise<OlEdition | null> {
  try {
    const fmt = p.format || "", vol = p.volume || 0;
    const [code, prefix] = OL_LANG[p.lang] || OL_LANG.en;
    const q = new URLSearchParams({ title: p.title.replace(/[:(].*$/, "").trim().slice(0, 120), limit: "25", fields: "key,title,author_name,edition_count" });
    const writer = p.author.split(",")[0].trim();
    if (writer) q.set("author", writer);
    const r = await fetch(`https://openlibrary.org/search.json?${q}`, { headers: UA, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    type Doc = { key: string; title?: string; author_name?: string[]; edition_count?: number };
    const w = NUM_WORD[vol] || "~";
    const volRe = vol ? new RegExp(`\\b(vol(ume)?|book|tome|t|part|no|#|issue)\\.?\\s*(0*${vol}|${w})\\b|\\b${w}\\b`, "i") : null;
    let works = ((await r.json()).docs as Doc[] || []).filter(d => sameBook(p, d.title, d.author_name)).sort((a, b) => (b.edition_count || 0) - (a.edition_count || 0));
    if (volRe) { const v = works.filter(d => volRe.test(d.title || "")); works = v.length ? v : works; }
    type E = { title?: string; subtitle?: string; edition_name?: string; physical_format?: string; number_of_pages?: number; publish_date?: string; isbn_13?: string[]; isbn_10?: string[]; languages?: { key: string }[]; publishers?: string[]; covers?: number[] };
    const lists = await Promise.all(works.slice(0, 3).map(wk => fetch(`https://openlibrary.org${wk.key}/editions.json?limit=200`, { headers: UA, signal: AbortSignal.timeout(8000) })
      .then(x => (x.ok ? x.json() : { entries: [] })).then(j => (j.entries || []) as E[]).catch(() => [] as E[])));
    const ed = lists.flat().map(e => {
      const isbn = to13((e.isbn_13 || [])[0] || (e.isbn_10 || [])[0] || "");
      const langs = (e.languages || []).map(l => l.key.split("/").pop());
      return {
        isbn, pages: Number(e.number_of_pages) || 0, year: Number(String(e.publish_date || "").match(/\d{4}/)?.[0]) || 0,
        publisher: (e.publishers || [])[0] || "", name: [e.title, e.subtitle, e.edition_name, e.physical_format].filter(Boolean).join(" "),
        cover: (e.covers || []).find(c => c > 0) || 0, ok: langs.length ? langs.includes(code) : prefix.test(isbn),
      };
    }).filter(e => e.isbn && e.ok);
    const pool = fmt === "boxset" ? ed.filter(e => /box|slipcase|\bset\b/i.test(e.name))
      : fmt === "issue" ? ed.filter(e => e.pages && e.pages < 48)
      : volRe ? ed.filter(e => volRe.test(e.name))
      : ed.filter(e => !e.pages || e.pages >= 40);
    if (!pool.length) return null;
    const known = (e: { pages: number }) => Number(e.pages > 0);
    pool.sort(fmt === "complete" ? (a, b) => b.pages - a.pages || b.year - a.year || b.cover - a.cover
      : fmt === "issue" ? (a, b) => b.year - a.year
      : (a, b) => known(b) - known(a) || b.year - a.year || b.pages - a.pages);
    const { ok: _ok, ...best } = pool[0];
    return best;
  } catch { return null; }
}
/** Does Open Library know this ISBN? (to check an ISBN) */
export async function isbnExists(isbn: string) {
  try { const r = await fetch(`https://openlibrary.org/isbn/${isbn}.json`, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(8000) }); return r.ok; } catch { return false; }
}


/** Open Library's record for exactly this ISBN: title, authors (names), pages. null if it doesn't know the ISBN. */
export async function olIsbnBook(isbn: string): Promise<{ title: string; authors: string[]; pages: number } | null> {
  try {
    const r = await fetch(`https://openlibrary.org/isbn/${isbn}.json`, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const e = await r.json() as { title?: string; subtitle?: string; number_of_pages?: number; authors?: { key: string }[]; works?: { key: string }[]; by_statement?: string };
    let keys = (e.authors || []).map(a => a.key);
    if (!keys.length && e.works?.[0]) {
      const w = await fetch(`https://openlibrary.org${e.works[0].key}.json`, { headers: UA, signal: AbortSignal.timeout(8000) }).then(x => x.ok ? x.json() : {}).catch(() => ({})) as { authors?: { author?: { key: string } }[] };
      keys = (w.authors || []).map(a => a.author?.key || "").filter(Boolean);
    }
    const authors = (await Promise.all(keys.slice(0, 4).map(k => fetch(`https://openlibrary.org${k}.json`, { headers: UA, signal: AbortSignal.timeout(8000) })
      .then(x => x.ok ? x.json() : {}).then((a: { name?: string }) => a.name || "").catch(() => "")))).filter(Boolean);
    const pages = Number(e.number_of_pages) || 0;
    return { title: [e.title, e.subtitle].filter(Boolean).join(": "), authors, pages: pages > 0 && pages < 5000 ? pages : 0 };
  } catch { return null; }
}
/** Page count of this exact edition (Open Library record for the ISBN), 0 if unknown. */
export async function pagesForIsbn(isbn: string) {
  try {
    const r = await fetch(`https://openlibrary.org/isbn/${isbn}.json`, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(8000) });
    if (!r.ok) return 0;
    const n = Number((await r.json()).number_of_pages) || 0;
    return n > 0 && n < 5000 ? n : 0;
  } catch { return 0; }
}


/**
 * Amazon's page for exactly this ISBN (Marc, 18 Dec 2026: descriptions and page counts are there when the catalogues
 * have none). amazon.co.uk, then amazon.com. The publisher's text, without the award banners and press quotes;
 * "Print length" for the pages; the byline for the authors. Null when Amazon has no page for the ISBN or won't answer.
 */
export async function amazonBook(isbn13: string): Promise<{ title: string; authors: string[]; pages: number; description: string } | null> {
  const isbn = isbn13.replace(/[^0-9X]/gi, "");
  // Books only: 977… is a magazine's ISSN barcode, the same for every issue (Stripburger #77 came back as #75).
  if (!/^97[89]\d{10}$/.test(isbn)) return null;
  const headers = { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "accept-language": "en-GB,en;q=0.9" };
  const get = async (url: string) => {
    try {
      const r = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(12000), cache: "no-store" });
      const t = r.ok ? await r.text() : "";
      return /captcha|api-services-support@amazon/i.test(t.slice(0, 20000)) && !t.includes("productTitle") ? "" : t;
    } catch { return ""; }
  };
  const i10 = isbn10(isbn);
  let html = "";
  for (const host of ["www.amazon.co.uk", "www.amazon.com"]) {
    if (i10) html = await get(`https://${host}/dp/${i10}`);
    if (!html.includes("productTitle")) {
      // 979 ISBNs have no ISBN-10: find the product through Amazon's search for the ISBN.
      const s = await get(`https://${host}/s?k=${isbn}&i=stripbooks`);
      const asin = s.match(/\/dp\/([0-9A-Z]{10})/)?.[1];
      html = asin ? await get(`https://${host}/dp/${asin}`) : "";
    }
    // Make sure it's this ISBN's page (the details list it).
    if (html.includes("productTitle") && (html.includes(isbn) || html.includes(`${isbn.slice(0, 3)}-${isbn.slice(3)}`) || (i10 && html.includes(i10)))) break;
    html = "";
  }
  if (!html) return null;
  const named: Record<string, string> = { amp: "&", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", nbsp: " ", hellip: "…", mdash: "—", ndash: "–" };
  const text = (x: string) => x.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (_, k) => named[k.toLowerCase()] ?? " ").replace(/[ \t]+/g, " ");
  const title = text(html.match(/id="productTitle"[^>]*>([\s\S]*?)<\/span>/)?.[1] || "").trim();
  // Byline: <span class="author"> <a>Name</a> … (Author) … — writers and artists only, not translators or editors.
  const by = html.slice(html.indexOf('id="bylineInfo"'), html.indexOf('id="bylineInfo"') + 8000);
  const authors = [...by.matchAll(/<span class="author[^"]*"[\s\S]*?<a[^>]*>([^<]+)<\/a>[\s\S]*?\(([^)]+)\)/g)]
    .filter(m => /author|illustrator|artist|writer|cartoonist/i.test(m[2])).map(m => text(m[1]).trim()).filter(a => a && a.length < 60);
  const pages = Number(html.match(/fiona_pages[\s\S]{0,600}?<span>\s*(\d{2,4})\s*pages/)?.[1] || html.match(/(\d{2,4}) pages/)?.[1] || 0);
  // Description: drop banners ("NAMED ONE OF THE BEST BOOKS…"), press quotes and their attributions.
  const raw = html.match(/id="bookDescription_feature_div"[\s\S]*?a-expander-content[^>]*>([\s\S]*?)<\/div>/)?.[1] || "";
  const paras = text(raw).split(/\n+/).map(p => p.trim()).filter(Boolean).filter(p => {
    const letters = p.replace(/[^A-Za-z]/g, "");
    if (letters.length && p.replace(/[^A-Z]/g, "").length / letters.length > 0.5) return false;          // SHOUTED banner
    if (/^["“”'‘’«]/.test(p) || /^[–—-]/.test(p)) return false;                                         // a quote, or "—Someone"
    if (/\b(Kirkus|Publishers Weekly|Booklist|New York Times|Guardian|bestsell|award|praise for)\b/i.test(p) && p.length < 200) return false;
    return p.length > 40;
  });
  let description = "";
  for (const p of paras) { if ((description + p).length > 1200) break; description += (description ? "\n\n" : "") + p; }
  // One long block: cut at the last full sentence before 1200 characters.
  if (!description && paras[0]) { const cut = paras[0].slice(0, 1200); const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! ")); description = end > 300 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "…"); }
  return { title, authors, pages, description };
}
