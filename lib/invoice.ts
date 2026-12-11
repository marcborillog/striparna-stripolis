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

/** Any other supplier's invoice: ask OpenAI to read the text into the same shape (needs OPENAI_API_KEY). */
export async function parseWithAI(text: string): Promise<Invoice | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You read comic-book supplier invoices. Reply with JSON only: {supplier, doc_no, date (YYYY-MM-DD), due (YYYY-MM-DD or null), lines:[{isbn, title, qty, sp_eur (retail price incl. VAT per copy), disc_pct, net_eur (line total we pay)}], transport_eur, total_eur}. Copy only what is printed on the invoice, never guess or complete anything; use 0 or \"\" when a value is missing." },
        { role: "user", content: text.slice(0, 30000) },
      ],
    }),
  });
  if (!res.ok) return null;
  const j = JSON.parse((await res.json()).choices?.[0]?.message?.content || "{}");
  const c = (x: unknown) => Math.round(Number(x || 0) * 100);
  const lines: InvoiceLine[] = (j.lines || []).map((l: Record<string, unknown>) => ({
    isbn: String(l.isbn || "").replace(/\D/g, ""), title: String(l.title || "?"), qty: Number(l.qty) || 1,
    sp_cents: c(l.sp_eur), disc_pct: Number(l.disc_pct) || 0, net_cents: c(l.net_eur), order: "",
  }));
  if (!lines.length) return null;
  return { supplier: String(j.supplier || "?"), doc_no: String(j.doc_no || ""), date: j.date || null, due: j.due || null, lines,
    transport_cents: c(j.transport_eur), total_cents: c(j.total_eur), copies: lines.reduce((a, x) => a + x.qty, 0), warnings: ["read by AI: check the lines"] };
}

/** Cost of one copy = its line net / qty + its share of transport (by value). */
export function withUnitCost<T extends InvoiceLine>(lines: T[], transport: number) {
  const sum = lines.reduce((a, l) => a + l.net_cents, 0) || 1;
  return lines.map(l => ({ ...l, unit_cost: Math.round((l.net_cents + transport * l.net_cents / sum) / l.qty) }));
}

/** Ask OpenAI to look over a box and say, in a few sentences, what to check. It never changes numbers. */
export async function aiReview(payload: unknown, lang: "sl" | "en"): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return lang === "sl" ? "OPENAI_API_KEY ni nastavljen." : "OPENAI_API_KEY is not set.";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        { role: "system", content: `You help a small comic shop in Ljubljana check a supplier invoice before the box arrives. You get the parsed lines (prices in euro cents), our matching products, and automatic warnings. In ${lang === "sl" ? "Slovenian" : "English"}, write at most 5 short bullet points: anything inconsistent (duplicates, odd prices, discounts, old back-orders included, titles we may already have), and what to do. Plain language, no intro. If everything looks fine, say so in one sentence. Never invent numbers that are not in the data.` },
        { role: "user", content: JSON.stringify(payload).slice(0, 30000) },
      ],
    }),
  });
  if (!res.ok) return `OpenAI: ${res.status}`;
  return ((await res.json()).choices?.[0]?.message?.content || "").trim();
}

/** Short shop descriptions in the team's voice, SL + EN. */
export type BookFacts = { title?: string; authors?: string[]; publisher?: string; year?: string; pages?: number; synopsis?: string; sources?: string[] };
/** Web description in SL + EN, written ONLY from facts found in reliable sources (never invented). null when there are no facts. */
export async function aiDescribe(p: { title: string; author: string; isbn: string; lang: string; edition?: string; facts?: BookFacts | null }): Promise<{ sl: string; en: string } | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const facts = p.facts !== undefined ? p.facts : await bookFacts(p).catch(() => null);
  if (!facts?.synopsis || facts.synopsis.length < 60) { console.log("aiDescribe: no sourced facts, no description", p.title); return null; }
  // Try the configured model, then current small models, in case one isn't available to this key.
  const models = [...new Set([process.env.OPENAI_MODEL, "gpt-4o-mini", "gpt-4.1-mini", "gpt-5-mini"].filter(Boolean) as string[])];
  let res: Response | null = null;
  let retried = false;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You write the short web description for a comic in Striparna Stripolis, an independent comic shop in Ljubljana. Voice: the shop team, warm, concrete, no hype words, no 'picked by' anyone. 2–3 sentences, max 320 characters each: what it is about and why it is worth reading. STRICT RULE: use ONLY the information in the facts field (taken from the publisher, libraries and shops); rewrite it in your own words, never copy. Never add plot, characters, dates, awards or anything else that is not in the facts, not even things you think you know. If the facts do not say what the book is about, reply {\"sl\": \"\", \"en\": \"\"}. Reply JSON {\"sl\": Slovenian text, \"en\": English text}." },
          { role: "user", content: JSON.stringify({ title: p.title, author: p.author, isbn: p.isbn, facts }) },
        ],
      }),
    });
    if (res.ok) break;
    const body = await res.text().catch(() => "");
    const code = /"code":\s*"([^"]+)"/.exec(body)?.[1] || /"type":\s*"([^"]+)"/.exec(body)?.[1] || "";
    const why = (/"message":\s*"([^"]{0,160})/.exec(body)?.[1] || "").replace(/sk-[A-Za-z0-9_-]+/g, "sk-…");
    console.error("aiDescribe: OpenAI", model, res.status, code, why);
    if (res.status === 404 || code === "model_not_found" || (res.status === 400 && /model|temperature|response_format/i.test(why))) continue;
    if ((res.status === 429 && !/insufficient_quota|credit_balance|billing/.test(code)) || res.status >= 500) {
      if (!retried) { retried = true; await new Promise(r => setTimeout(r, 2500)); i--; continue; }
    }
    throw new Error(`openai:${res.status}:${code}:${why}`);
  }
  if (!res?.ok) throw new Error("openai:404:model_not_found");
  const j = JSON.parse((await res.json()).choices?.[0]?.message?.content || "{}");
  return j.sl && j.en ? { sl: String(j.sl), en: String(j.en) } : null;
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

/** Facts about the book for the AI description: publisher, year, pages, synopsis. Google Books, else a web search with sources. */
export async function bookFacts(p: { isbn: string; title: string; author: string }): Promise<BookFacts | null> {
  const g = await googleBook(p).catch(() => null);
  const v = g?.volumeInfo as (GBook["volumeInfo"] & { publisher?: string; publishedDate?: string }) | undefined;
  if (v?.description) return { title: v.title, authors: v.authors, publisher: v.publisher, year: v.publishedDate?.slice(0, 4), pages: v.pageCount, synopsis: v.description.replace(/<[^>]+>/g, " ").slice(0, 1500), sources: ["books.google.com"] };
  const w = await webBook(p);
  return w ? { title: w.title, authors: w.authors, publisher: w.publisher, year: w.year, pages: w.pages, synopsis: w.synopsis, sources: w.sources } : null;
}

export type WebBook = { title: string; authors: string[]; publisher: string; year: string; isbn: string; pages: number; price: number; currency: string; cover_url: string; synopsis: string; sources: string[] };
/** Our own shops (this site, the old Ecwid store): never a source about a book, that would be circular. */
export const OWN_SITE = /striparna|company\.site|ecwid/i;
/** Same book? At least half of the title's words appear in what the source calls it (or the ISBN is the one we asked for). */
const titleFits = (want: string, got: string) => {
  const a = words(want.replace(/\(.*?\)/g, "")), b = new Set(words(got));
  return !!got && (!a.length || a.filter(w => b.has(w)).length >= Math.ceil(a.length / 2)) && sameNumber(want, got);
};
/** "Mike Mignola, Mike Mignola" → "Mike Mignola". */
export const uniqAuthors = (list: string[]) => [...new Map(list.map(a => a.trim()).filter(Boolean).map(a => [a.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), a])).values()];
const isbnOk = (i: string) => {
  if (/^97[89]\d{10}$/.test(i)) return [...i].reduce((t, d, k) => t + Number(d) * (k % 2 ? 3 : 1), 0) % 10 === 0;
  if (/^\d{9}[\dX]$/i.test(i)) return [...i.toUpperCase()].reduce((t, d, k) => t + (d === "X" ? 10 : Number(d)) * (10 - k), 0) % 11 === 0;
  return false;
};
/** Looks the book up on the web (OpenAI web search): publisher, ISBN, pages, list price, cover, synopsis — every value
 *  must come from a page it cites. Works for books Open Library / Google don't have (e.g. Slovenian comics). null if nothing reliable. */
export async function webBook(p: { title: string; author: string; isbn: string; edition?: string; lang?: string }): Promise<WebBook | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key || (!p.title.trim() && !p.isbn)) return null;
  const book = [p.title && `"${p.title}"`, p.author && `by ${p.author}`, p.isbn && `ISBN ${p.isbn}`, p.edition && `(${p.edition})`].filter(Boolean).join(" ");
  const LANGS: Record<string, string> = { sl: "Slovenian", en: "English", fr: "French", de: "German", es: "Spanish", it: "Italian", hr: "Croatian", sr: "Serbian" };
  const langName = LANGS[p.lang || ""] || "";
  const word = p.lang === "sl" ? "strip" : p.lang === "hr" || p.lang === "sr" ? "strip" : p.lang === "fr" ? "BD" : "comic";
  const q = `Find this ${langName ? `${langName} ` : ""}comic / graphic novel on the web: ${book}. `
    + `Search several times if needed, e.g. "${p.title}" ${word}${p.author ? `, "${p.title}" ${p.author.split(",")[0]}` : ""}, "${p.title}" + publisher / založba / ISBN${p.isbn ? `, ${p.isbn}` : ""}. Small local publishers, national library catalogues (COBISS for Slovenia), newspapers and bookshops all count. `
    + `Report ONLY what those pages state about exactly this book; never fill a field from memory or by guessing: leave it "" or 0 instead. `
    + `Reply with ONLY a JSON object: {"found": true|false, "title": "", "authors": [""], "publisher": "", "year": "", "isbn": "ISBN-13 printed on a source", "pages": 0, "price": 0 (the publisher's full list / cover price, not a discounted one), "currency": "EUR|USD|GBP", "cover_url": "direct URL of the cover image (jpg/png/webp) from a source page, or \"\"", "synopsis": "what the book is about, as described by the sources (max 800 chars, in the sources' language), or \"\"", "sources": ["URLs you used, the publisher's page first"]}. If you can't find this exact book, reply {"found": false}.`;
  // Small model first; if it finds nothing (or isn't available), the bigger one searches harder.
  for (const [model, tool] of [[process.env.OPENAI_SEARCH_MODEL || "gpt-4.1-mini", "web_search"], ["gpt-4.1", "web_search"], ["gpt-4o-mini", "web_search_preview"]]) {
    try {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(60_000), body: JSON.stringify({ model, tools: [{ type: tool }], input: q }),
      });
      if (!res.ok) { console.error("webBook: OpenAI", model, res.status, ((await res.json().catch(() => ({}))).error || {}).code || ""); continue; }
      const j = await res.json();
      type Part = { text?: string; annotations?: { type?: string; url?: string }[] };
      const parts: Part[] = (j.output || []).flatMap((o: { content?: Part[] }) => o.content || []);
      const txt = parts.map(c => c.text || "").join(" ");
      const cited = parts.flatMap(c => (c.annotations || []).filter(a => a.url).map(a => String(a.url)));
      const m = txt.match(/\{[\s\S]*\}/);
      const b = m ? JSON.parse(m[0]) : {};
      const sources = [...new Set([...(Array.isArray(b.sources) ? b.sources.map(String) : []), ...cited].filter(u => /^https?:\/\//.test(u) && !OWN_SITE.test(u)))].slice(0, 8);
      if (!b.found || !sources.length) { console.log("webBook: not found", p.title, model); continue; }
      const isbn = String(b.isbn || "").replace(/[^0-9X]/gi, "");
      // A different book (same words, other title) or another edition's ISBN: not this book, don't use it.
      const typed = p.isbn.replace(/[^0-9X]/gi, "");
      // We know the ISBN: the source must be about that ISBN (another ISBN = another book or edition).
      // We don't: the title must fit (same words, same volume number) and, if we know the writer, so must the writer.
      const surname = words((p.author || "").split(",")[0]).pop();
      const authorsGot: string[] = Array.isArray(b.authors) ? b.authors.map(String) : [];
      const fits = typed && isbnOk(typed) ? (isbn === typed || (!isbn && titleFits(p.title, String(b.title || ""))))
        : titleFits(p.title, String(b.title || "")) && (!surname || !authorsGot.length || authorsGot.some(x => words(x).includes(surname)));
      if (!fits) { console.log("webBook: other book", p.title, "≠", b.title, b.isbn, model); continue; }
      const price = Number(String(b.price ?? "").replace(",", ".").replace(/[^0-9.]/g, ""));
      const out: WebBook = {
        title: String(b.title || ""), authors: Array.isArray(b.authors) ? b.authors.map(String).filter(Boolean) : [], publisher: String(b.publisher || ""),
        year: String(b.year || "").match(/\d{4}/)?.[0] || "", isbn: isbnOk(isbn) ? isbn : "", pages: Number(b.pages) > 0 && Number(b.pages) < 5000 ? Number(b.pages) : 0,
        price: price > 0 && price < 500 ? Math.round(price * 100) / 100 : 0, currency: String(b.currency || ""),
        cover_url: /^https?:\/\//.test(String(b.cover_url || "")) && !OWN_SITE.test(String(b.cover_url)) ? String(b.cover_url) : "", synopsis: String(b.synopsis || "").slice(0, 1200), sources,
      };
      // The model's cover URL must really be a picture; otherwise take the cover the source page itself shows (og:image).
      if (out.cover_url && !(await getImage(out.cover_url, 4000))) out.cover_url = "";
      // Read the first source pages ourselves: their own cover image (og:image) and description back up / replace the model's.
      // Publisher / bookshop pages first (their og:image is the cover); news and social pages last (often a photo of the author).
      const rank = (u: string) => /facebook|instagram|youtube|twitter|x\.com|radio|vecer|delo\.si|mladina|rtvslo|news|novice|wikipedia/i.test(u) ? 2 : /strip|knjig|book|shop|trgovina|izdelek|product|zalozba|aristej|emka|bukla|mladinska/i.test(u) ? 0 : 1;
      for (const url of [...sources].sort((a, b) => rank(a) - rank(b)).slice(0, 6)) {
        if (out.cover_url && out.synopsis.length > 120) break;
        if (rank(url) === 2 && !out.cover_url) { const pg = await pageMeta(url); if (pg && out.synopsis.length < 120 && pg.description.length > out.synopsis.length) out.synopsis = pg.description; continue; }
        const pg = await pageMeta(url);
        if (!pg) continue;
        if (!out.cover_url && pg.image && (await getImage(pg.image, 4000))) out.cover_url = pg.image;
        if (out.synopsis.length < 120 && pg.description.length > out.synopsis.length) out.synopsis = pg.description;
      }
      // Still no cover: one more search only for the pages that show it (publisher, bookshops), then their og:image.
      if (!out.cover_url) out.cover_url = await webCoverUrl({ title: out.title || p.title, author: p.author, isbn: out.isbn || p.isbn }, key, model, tool);
      console.log("webBook", JSON.stringify({ title: out.title, isbn: out.isbn, pages: out.pages, price: out.price, cover: !!out.cover_url, synopsis: out.synopsis.length, sources: sources.slice(0, 3) }));
      return out;
    } catch (e) { console.error("webBook", model, (e as Error).message); }
  }
  return null;
}
/** Pages that show this book's cover (publisher / bookshop product pages), via a web search; returns the first real cover image. */
async function webCoverUrl(p: { title: string; author: string; isbn: string }, key: string, model: string, tool: string): Promise<string> {
  try {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({ model, tools: [{ type: tool }], input: `Find web pages that show the front cover of the book "${p.title}"${p.author ? ` by ${p.author}` : ""}${p.isbn ? ` (ISBN ${p.isbn})` : ""}: the publisher's product page and online bookshops selling it. Reply with ONLY a JSON array of up to 6 page URLs (and direct image URLs of the cover if you see them), product pages first.` }),
    });
    if (!res.ok) return "";
    const j = await res.json();
    type Part = { text?: string; annotations?: { url?: string }[] };
    const parts: Part[] = (j.output || []).flatMap((o: { content?: Part[] }) => o.content || []);
    const urls = [...new Set([...parts.map(c => c.text || "").join(" ").matchAll(/https?:\/\/[^\s"'\]<>]+/g)].map(m => m[0].replace(/[).,]+$/, "")).concat(parts.flatMap(c => (c.annotations || []).map(a => String(a.url || "")))).filter(Boolean))];
    for (const u of urls.filter(u => /\.(jpe?g|png|webp)(\?|$)/i.test(u) && !OWN_SITE.test(u))) if (await getImage(u, 4000)) return u;
    for (const u of urls.filter(u => !/\.(jpe?g|png|webp)(\?|$)/i.test(u) && !/facebook|instagram|youtube|twitter|x\.com/i.test(u) && !OWN_SITE.test(u)).slice(0, 6)) {
      const pg = await pageMeta(u);
      if (pg?.image && (await getImage(pg.image, 4000))) return pg.image;
    }
  } catch { /* nothing */ }
  return "";
}
/** og:image and description of a web page (to take a cover and synopsis straight from the source). */
async function pageMeta(url: string): Promise<{ image: string; description: string } | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": BROWSER_UA, accept: "text/html,*/*;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(10_000) });
    if (!r.ok || !/text\/html/.test(r.headers.get("content-type") || "")) return null;
    const h = (await r.text()).slice(0, 600_000);
    const meta = (k: string) => (h.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']+)`, "i")) || h.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${k}["']`, "i")))?.[1] || "";
    const dec = (x: string) => x.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
    let image = dec(meta("og:image"));
    if (image && !/^https?:/.test(image)) image = new URL(image, url).href;
    return { image, description: dec(meta("og:description") || meta("description")).slice(0, 1200) };
  } catch { return null; }
}
/** A cover image URL found on the web, if it really is a picture. */
/** The cover image a web page shows for this book (for books the catalogues don't have). */
export async function webCoverImage(p: { isbn: string; title: string; author: string }) {
  const w = await webBook(p).catch(() => null);
  if (!w?.cover_url) return null;
  const img = await getImage(w.cover_url, 4000);
  return img ? { url: w.cover_url, ...img } : null;
}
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
/** Does Open Library know this ISBN? (to check an ISBN the AI suggested) */
export async function isbnExists(isbn: string) {
  try { const r = await fetch(`https://openlibrary.org/isbn/${isbn}.json`, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(8000) }); return r.ok; } catch { return false; }
}

/** Why the AI didn't answer: no key, or a key OpenAI refuses. "" when it's fine. */
export async function aiKeyProblem(): Promise<"" | "missing" | "invalid"> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return "missing";
  try {
    const r = await fetch("https://api.openai.com/v1/models", { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) });
    return r.status === 401 ? "invalid" : "";
  } catch { return ""; }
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

/** The publisher's list price of this edition, looked up on the web (OpenAI web search). 0 when no source gives it: never estimated. */
export async function aiPrice(p: { title: string; author: string; isbn: string; edition?: string }): Promise<number> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return 0;
  const num = (x: unknown) => { const n = Number(String(x ?? "").replace(",", ".").replace(/[^0-9.]/g, "")); return n > 0 && n < 500 ? Math.round(n * 100) / 100 : 0; };
  const ask = async (body: object) => {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(45_000), body: JSON.stringify(body),
    });
    if (!res.ok) { console.error("aiPrice: OpenAI", res.status, ((await res.json().catch(() => ({}))).error || {}).code || ""); return ""; }
    return String((await res.json()).choices?.[0]?.message?.content || "");
  };
  const book = `${p.title}${p.author ? ` by ${p.author}` : ""}${p.isbn ? `, ISBN ${p.isbn}` : ""}${p.edition ? ` (${p.edition})` : ""}`;
  try {
    // 1. Look it up on the web: the price the publisher / big retailers list for exactly this ISBN.
    //    Responses API with the web search tool; models tried in order (projects don't all have the same ones).
    const q = `Find the publisher's official list price (MSRP / cover price / RRP, the full price printed on the book) of this book: ${book}. Search for this exact ISBN on the publisher's site, the distributor (PRH, Diamond, Lunar) or bookshop listings that show 'list price'. Retailers like Amazon or bookstores.com often show DISCOUNTED prices: do not use those. If sources disagree, take the publisher's / the highest new-copy list price. Answer with ONLY one line: PRICE <number> <USD|EUR|GBP>. If you really cannot find it, answer PRICE 0.`;
    let found = 0;
    for (const [model, tool] of [[process.env.OPENAI_SEARCH_MODEL || "gpt-4.1-mini", "web_search"], ["gpt-4o-mini", "web_search_preview"], ["gpt-4.1-mini", "web_search_preview"]]) {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(45_000), body: JSON.stringify({ model, tools: [{ type: tool }], input: q }),
      }).catch(() => null);
      if (!res?.ok) { console.error("aiPrice: search", model, tool, res?.status, res ? ((await res.json().catch(() => ({}))).error || {}).code || "" : "timeout"); continue; }
      const j = await res.json();
      const txt = String(j.output_text || (j.output || []).flatMap((o: { content?: { text?: string }[] }) => o.content || []).map((c: { text?: string }) => c.text || "").join(" "));
      found = num(txt.match(/PRICE\s*[$€£]?\s*([0-9]+(?:[.,][0-9]{1,2})?)/i)?.[1]);
      console.log("aiPrice: search", model, found || "none", txt.slice(0, 80).replace(/\s+/g, " "));
      break;
    }
    if (found) return found;
    return 0; // never estimate: an empty price is better than an invented one
  } catch (e) { console.error("aiPrice", (e as Error).message); return 0; }
}
