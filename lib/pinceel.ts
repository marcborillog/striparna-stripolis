/**
 * Is a title on the shelf at Pinceel right now? (Marc, 16 Dec 2026: we only order what Pinceel has in stock,
 * anything else takes too long.) Read from Pinceel's public search by ISBN, no login, no AI.
 * "LEVERBAAR OP STOCK" = in stock; "LEVERBAAR NIET OP STOCK" = can be ordered but not in stock.
 */
export type PinceelState = "stock" | "nostock" | "absent" | "error";
export type PinceelHit = { state: PinceelState; price_cents: number | null; label: string };

export async function pinceelLookup(isbn: string): Promise<PinceelHit> {
  if (!/^\d{13}$/.test(isbn)) return { state: "absent", price_cents: null, label: "" };
  try {
    const r = await fetch(`https://www.pinceel.be/search3.php?lang=nl&q=${isbn}`, {
      headers: { "user-agent": "StripolisShop/1.0 (comic shop)" }, signal: AbortSignal.timeout(8000), cache: "no-store",
    });
    if (!r.ok) return { state: "error", price_cents: null, label: `HTTP ${r.status}` };
    const text = Buffer.from(await r.arrayBuffer()).toString("latin1")
      .replace(/&euro;/g, "€").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "")
      .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
    const i = text.indexOf(`ISBN : ${isbn}`);
    if (i < 0) return { state: "absent", price_cents: null, label: "" };
    const m = text.slice(i, i + 240).match(/ISBN : \d+ (.*?) €\s*([\d.]+)/);
    const label = (m?.[1] || "").trim();
    const price_cents = m ? Math.round(parseFloat(m[2]) * 100) : null;
    if (/NIET OP STOCK/i.test(label)) return { state: "nostock", price_cents, label };
    if (/OP STOCK/i.test(label)) return { state: "stock", price_cents, label };
    return { state: "nostock", price_cents, label };
  } catch (e) {
    return { state: "error", price_cents: null, label: (e as Error).message };
  }
}

/** Look up many ISBNs, a few at a time so Pinceel's server isn't hammered. */
export async function pinceelLookupAll(isbns: string[], at = 8) {
  const out = new Map<string, PinceelHit>();
  const queue = [...new Set(isbns)];
  await Promise.all(Array.from({ length: at }, async () => {
    for (let isbn = queue.shift(); isbn; isbn = queue.shift()) out.set(isbn, await pinceelLookup(isbn));
  }));
  return out;
}
