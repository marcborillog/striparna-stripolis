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
        { role: "system", content: "You read comic-book supplier invoices. Reply with JSON only: {supplier, doc_no, date (YYYY-MM-DD), due (YYYY-MM-DD or null), lines:[{isbn, title, qty, sp_eur (retail price incl. VAT per copy), disc_pct, net_eur (line total we pay)}], transport_eur, total_eur}. Use 0 when a number is missing." },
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
export async function aiDescribe(p: { title: string; author: string; isbn: string; lang: string }): Promise<{ sl: string; en: string; author: string } | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.6, response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You write the short web description for a comic in Striparna Stripolis, an independent comic shop in Ljubljana. Voice: the shop team, warm, knowledgeable, concrete, no hype words, no 'picked by' anyone. 2–3 sentences, max 320 characters each: what it is about and why it is worth reading. Only state facts you are sure about; if unsure about the book, describe it carefully in general terms. Reply JSON {\"sl\": Slovenian text, \"en\": English text, \"author\": the writer and artist as \"Writer, Artist\" if you are sure, else \"\"}." },
        { role: "user", content: JSON.stringify(p) },
      ],
    }),
  });
  if (!res.ok) return null;
  const j = JSON.parse((await res.json()).choices?.[0]?.message?.content || "{}");
  return j.sl && j.en ? { sl: String(j.sl), en: String(j.en), author: String(j.author || "").slice(0, 200) } : null;
}

/** A cover from Open Library: by ISBN first, otherwise by title + author. */
export async function findCover(p: { isbn: string; title: string; author: string }): Promise<string | null> {
  const ok = async (url: string) => {
    try { const r = await fetch(`${url}?default=false`, { method: "HEAD", redirect: "follow" }); return r.ok; } catch { return false; }
  };
  if (/^\d{10,13}$/.test(p.isbn)) {
    const url = `https://covers.openlibrary.org/b/isbn/${p.isbn}-L.jpg`;
    if (await ok(url)) return url;
  }
  try {
    const q = new URLSearchParams({ title: p.title.replace(/[,:].*$/, "").slice(0, 120), limit: "5", fields: "cover_i,title,author_name" });
    const writer = p.author.split(",")[0].trim();
    if (writer) q.set("author", writer);
    const r = await fetch(`https://openlibrary.org/search.json?${q}`, { headers: { "user-agent": "StripolisShop/1.0" } });
    if (r.ok) {
      const j = await r.json();
      const hit = (j.docs || []).find((d: { cover_i?: number }) => d.cover_i);
      if (hit) return `https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg`;
    }
  } catch { /* offline */ }
  return null;
}
