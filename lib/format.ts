import type { Lang } from "./types";

export const euro = (cents: number, lang: Lang = "sl") =>
  new Intl.NumberFormat(lang === "sl" ? "sl-SI" : "en-IE", { style: "currency", currency: "EUR" }).format(cents / 100);

export const TZ = "Europe/Ljubljana";

/** Today's date (YYYY-MM-DD), weekday (0 = Monday) and HH:MM in Ljubljana. */
export function nowInLjubljana(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find(p => p.type === t)?.value || "";
  const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
  return { date: `${get("year")}-${get("month")}-${get("day")}`, dow: wd, time: `${get("hour")}:${get("minute")}` };
}

export function addDaysISO(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function dowOfISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** Text for searching: lower case, no accents (č → c), punctuation as spaces. */
export const fold = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** How a word sounds, roughly, so "nech", "nets" or "nec" all find "Neč" (Marc, 15 Dec: no č/š/ž on his keyboard).
 *  Applied to both the search and the titles, so it can only add matches. */
const sound = (x: string) => x.replace(/tch|tsch|ch|ts|tz|cz/g, "c").replace(/sch|sh|sz/g, "s").replace(/zh/g, "z").replace(/([a-z])\1+/g, "$1");
/** Edit distance between a and b, giving up past max. */
function near(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...cur) > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}
/** Is w in hay, allowing a typo or two in longer words (spaces in the title don't count: "necnouga" finds "Neč nouga"). */
function fuzzyIn(w: string, hay: string, typos: boolean) {
  if (hay.includes(w)) return true;
  const tight = hay.replace(/ /g, "");
  if (tight.includes(w)) return true;
  if (!typos) return false;
  const max = w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0;
  if (!max) return false;
  // Only from the start of a word ("tintin" must not find "painTINgs").
  const starts: number[] = []; let k = 0;
  for (const part of hay.split(" ")) { starts.push(k); k += part.length; }
  for (const i of starts)
    for (let len = w.length - max; len <= w.length + max; len++) if (i + len <= tight.length && near(w, tight.slice(i, i + len), max)) return true;
  return false;
}
/** Does a product match a search? Every word must appear (any order; accents, č/š/ž, punctuation and small typos ignored); an ISBN matches too. */
/** typos: also allow a typo or two; the shop only uses this when the plain search finds nothing. */
export function matchesSearch(q: string, p: { title: string; author: string; isbn?: string | null; house?: boolean }, typos = false) {
  const words = fold(q).split(" ").filter(Boolean).map(sound);
  if (!words.length) return true;
  const digits = q.replace(/[^0-9Xx]/g, "");
  if (digits.length >= 10 && p.isbn && p.isbn.replace(/[^0-9Xx]/g, "") === digits) return true;
  // Books we published are found by "Stripolis" too (Marc, 14 Dec).
  const hay = sound(fold(`${p.author} ${p.title}${p.house ? " stripolis" : ""}`));
  return words.every(w => fuzzyIn(w, hay, typos));
}
