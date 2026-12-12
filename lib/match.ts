// Is an invoice title the same comic as one we already have? Deterministic (ISBN, then title + volume); no AI.
const NUM: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", i: "1", ii: "2", iii: "3", iv: "4", v: "5" };
const DROP = new Set(["the", "of", "a", "an", "and", "hc", "tp", "pb", "sc", "gn", "international", "edition", "ed", "vol", "volume", "book", "part", "no", "nr", "deluxe", "new", "paperback", "hardcover", "trade", "anniversary", "th"]);

export function norm(title: string) {
  const words = title.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean)
    .map(w => NUM[w] ?? w.replace(/^0+(\d)/, "$1"));
  const nums = words.filter(w => /^\d{1,3}$/.test(w));
  const toks = new Set(words.filter(w => !DROP.has(w) && !/^\d+$/.test(w)));
  return { toks, num: nums[nums.length - 1] ?? "" };
}

/** 0..1: how sure we are that two titles are the same book. Different volume numbers never match. */
export function similarity(a: string, b: string) {
  const x = norm(a), y = norm(b);
  if (x.num !== y.num) return 0;
  if (!x.toks.size || !y.toks.size) return 0;
  let both = 0; for (const t of x.toks) if (y.toks.has(t)) both++;
  return both / Math.max(x.toks.size, y.toks.size); // all words of the shorter title AND most of the longer one
}

export type Cand = { id: number; title: string; author: string; isbn: string };

export function bestMatch(title: string, products: Cand[], min = 0.6) {
  let best: Cand | null = null, score = 0;
  for (const p of products) { const s = similarity(title, p.title); if (s > score) { score = s; best = p; } }
  return score >= min ? { p: best!, score } : null;
}


/** A supplier's invoice title as a shop title, plus the format it tells us:
 *  "BATMAN THE KILLING JOKE HC" → "Batman the Killing Joke"; "Saga of the Swamp Thing 01" → "Saga of the Swamp Thing, Vol. 1" (volume 1);
 *  "… Box Set" → box set; "… Omnibus / Complete / 3-in-1" → complete. Only removes the trade abbreviations; never adds words. */
export function cleanInvoiceTitle(raw: string): { title: string; format: "" | "volume" | "complete" | "boxset"; volume: number | null } {
  let t = raw.replace(/\s+/g, " ").trim();
  t = t.replace(/\((?:MR|C:[^)]*|res|new ptg|o\/a)\)/gi, " ");                       // distributor codes
  t = t.replace(/\b(?:HC|TP|TPB|PB|SC|GN|HCV|DLX ED|INTL ED|International Edition)\b\.?/gi, " "); // binding / market labels
  t = t.replace(/\s+/g, " ").replace(/[\s,:–-]+$/, "").trim();
  let volume: number | null = null;
  const v = t.match(/\b(?:vol\.?|volume|book|bk|tome)\s*0*(\d{1,3})\b/i);
  if (v) { volume = Number(v[1]); t = t.replace(v[0], `Vol. ${volume}`); }
  else {
    const z = t.match(/(?:^|\s)0(\d)(?=\s|$)|(?:^|\s)(\d{1,2})$/); // "Omnibus 01 Seed of …" / "Swamp Thing 3"
    if (z) { volume = Number(z[1] || z[2]); t = t.replace(z[0], z[0].startsWith(" ") ? ` Vol. ${volume}` : `Vol. ${volume}`).replace(/\s+/g, " ").trim(); }
  }
  const format = /box ?set|slipcase/i.test(t) ? "boxset" : volume ? "volume" : /omnibus|complete|compendium|library edition|absolute|3-in-1/i.test(t) ? "complete" : "";
  return { title: t || raw.trim(), format, volume: volume && volume > 0 && volume < 500 ? volume : null };
}
