/**
 * Postage by weight and zone (Pošta Slovenije price lists checked 10 Dec 2026).
 * Slovenia: tracked letter / navadni paket. Abroad: tracked "blagovno pismo" up to 2 kg, parcel above.
 * Prices are rounded up a little to pay for the envelope. Shared by the cart (client) and checkout (server).
 */

export type Zone = "si" | "eu" | "europe" | "world";

/** Grams of envelope and cardboard added to every parcel. */
export const PACKAGING_G = 150;
/** Heaviest parcel we sell online (Slovenia; abroad the table stops at 10 kg); above it the customer writes to us. */
export const MAX_G = 31500;

// [up to grams, cents]
const RATES: Record<Zone, [number, number][]> = {
  si: [[2000, 450], [5000, 550], [10000, 1100], [20000, 1450], [31500, 1900]],
  eu: [[500, 850], [1000, 1000], [2000, 1400], [5000, 2100], [10000, 2900]],
  europe: [[500, 950], [1000, 1250], [2000, 1800], [5000, 2700], [10000, 3850]],
  world: [[500, 1200], [1000, 1700], [2000, 2700], [5000, 3400], [10000, 5700]],
};
export const RATE_TABLE = RATES;

const EU = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "ES", "SE"];
const EUROPE = ["GB", "CH", "NO", "IS", "LI", "RS", "BA", "ME", "MK", "AL", "XK", "UA", "MD", "AD", "MC", "SM", "VA", "TR", "GE", "AM"];
const WORLD = ["US", "CA", "AU", "NZ", "JP", "KR", "TW", "SG", "IL", "BR", "AR", "CL", "MX", "ZA", "IN", "CN", "HK", "AE"];

/** Countries offered in the cart, Slovenia first, then by zone. */
export const COUNTRIES = ["SI", ...EU, ...EUROPE, ...WORLD];

export function zoneOf(code: string): Zone | null {
  const c = code.toUpperCase();
  if (c === "SI") return "si";
  if (EU.includes(c)) return "eu";
  if (EUROPE.includes(c)) return "europe";
  if (WORLD.includes(c)) return "world";
  return null;
}

/** Outside the EU (Marc, 22 Dec 2026, after a 916 g parcel to Singapore that the post office would weigh over 1 kg):
 *  a parcel this close below a band's limit pays the next band, so a heavier envelope or book can't cost us money. */
export const FAR_MARGIN_G = 100;

/** Postage in cents for a parcel of `grams` (packaging included), or null if too heavy / unknown country. */
export function postage(code: string, grams: number): number | null {
  const z = zoneOf(code);
  if (!z || grams > MAX_G) return null;
  const bands = RATES[z];
  let i = bands.findIndex(([g]) => grams <= g);
  if (i < 0) return null;
  if ((z === "europe" || z === "world") && grams > bands[i][0] - FAR_MARGIN_G && i + 1 < bands.length) i++;
  return bands[i][1];
}

/** Grams we assume for a product whose weight is still unknown. */
export const DEFAULT_G = 600;
/** Without a page count: an omnibus / complete edition, and a box set. */
export const BIG_G = 1500;
export const BOXSET_G = 2000;
/** Postage weight of a product: its stored weight, else estimated from pages, else a cautious guess from its format / title. */
export function productGrams(p: { weight_g?: number | null; pages?: number | null; format?: string | null; title?: string | null }): number {
  if (p.weight_g && p.weight_g > 0) return p.weight_g;
  const t = p.title || "";
  return estimateGrams({ pages: p.pages, boxset: p.format === "boxset" || /box ?set|slipcase|komplet|\bset\b/i.test(t), big: p.format === "complete" || /omnibus|integral|complete|3-in-1|deluxe/i.test(t) });
}

/**
 * Estimated weight of a book: pages × page area × paper weight, plus the cover.
 * Paper ~100 g/m² (two printed pages per leaf → 50 g/m² per page). Checked against books with known
 * weights (Persepolis, Pyongyang, Mooncop, Hostage, American Elf): within about ±25 %; a 15 % margin is added
 * so we rarely charge less than the post office does.
 */
export function estimateGrams(o: { pages?: number | null; hardcover?: boolean; widthCm?: number | null; heightCm?: number | null; big?: boolean; boxset?: boolean }): number {
  // No page count: err on the heavy side so postage is never undercharged.
  if (!o.pages || o.pages < 4) return o.boxset ? BOXSET_G : o.big ? BIG_G : DEFAULT_G;
  const w = o.widthCm && o.widthCm > 5 ? o.widthCm : 17;
  const h = o.heightCm && o.heightCm > 5 ? o.heightCm : 26;
  const area = (w / 100) * (h / 100);
  return Math.round((o.pages * area * 50 + (o.hardcover ? 150 : 30)) * 1.15); // +15 % safety margin
}

export function parcelGrams(lines: { grams: number; qty: number }[]): number {
  return lines.reduce((s, l) => s + l.grams * l.qty, 0) + PACKAGING_G;
}

export function countryName(code: string, lang: "sl" | "en"): string {
  try { return new Intl.DisplayNames([lang === "sl" ? "sl" : "en"], { type: "region" }).of(code) || code; } catch { return code; }
}
