// Is an invoice title the same comic as one we already have? Deterministic first, AI for the rest.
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

/** Ask OpenAI which of our products each unmatched invoice line is. Returns line index → product id. */
export async function aiMatch(lines: { i: number; title: string; isbn: string }[], products: Cand[]): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  const key = process.env.OPENAI_API_KEY;
  if (!key || !lines.length) return out;
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Match each invoice line to the SAME book in the shop's catalogue, or null if it is not there. Same book = same work AND same volume number (Vol. 1 ≠ Vol. 2; a box set ≠ a single volume; an omnibus ≠ a single issue). Edition wording (HC, international edition, deluxe) can differ. Reply JSON: {\"matches\":[{\"i\":line index,\"id\":catalogue id or null}]}" },
          { role: "user", content: JSON.stringify({ lines, catalogue: products.map(p => ({ id: p.id, title: p.title, author: p.author })) }) },
        ],
      }),
    });
    if (!res.ok) return out;
    const j = JSON.parse((await res.json()).choices?.[0]?.message?.content || "{}");
    const ids = new Set(products.map(p => p.id));
    for (const m of j.matches || []) if (Number.isInteger(m.i) && ids.has(Number(m.id))) out.set(m.i, Number(m.id));
  } catch { /* no AI: the deterministic match stands */ }
  return out;
}
