import { unstable_cache } from "next/cache";
import { sql } from "./db";
import { dict, type Dict } from "./i18n";
import type { Lang } from "./types";

/* Website texts edited in the admin (Marc, 14 Dec 2026): Izar checks and edits the Slovenian, Marc the English.
 * The texts in the code are the defaults; what is saved in the admin (settings 'texts') replaces them, text by text.
 * A text is addressed by its group and path, e.g. "site.nav.shop" or "about.marc.0", the same for both languages.
 * When the Slovenian of a text changes, the English is marked "to check" for Marc, and the other way round. */

export type TextStore = { sl: Record<string, string>; en: Record<string, string>; check: { en: string[]; sl: string[] } };
const EMPTY: TextStore = { sl: {}, en: {}, check: { en: [], sl: [] } };

export const getTextStore = unstable_cache(async (): Promise<TextStore> => {
  try {
    const [row] = await sql<{ value: Partial<TextStore> }[]>`select value from settings where key = 'texts'`;
    const v = row?.value || {};
    return { sl: v.sl || {}, en: v.en || {}, check: { en: v.check?.en || [], sl: v.check?.sl || [] } };
  } catch { return EMPTY; }
}, ["texts"], { tags: ["site"], revalidate: 21600 });

/** Every editable text (strings only, not the little functions) in an object, with its path. */
export function leaves(obj: unknown, prefix: string, out: [string, string][] = []): [string, string][] {
  if (typeof obj === "string") out.push([prefix, obj]);
  else if (Array.isArray(obj)) obj.forEach((x, i) => leaves(x, `${prefix}.${i}`, out));
  else if (obj && typeof obj === "object") for (const [k, v] of Object.entries(obj)) leaves(v, `${prefix}.${k}`, out);
  return out;
}

/** A copy of obj with the saved texts in place of the defaults. */
export function applyTexts<T>(obj: T, saved: Record<string, string>, prefix: string): T {
  if (typeof obj === "string") return (saved[prefix] ?? obj) as T;
  if (Array.isArray(obj)) return obj.map((x, i) => applyTexts(x, saved, `${prefix}.${i}`)) as T;
  if (obj && typeof obj === "object") return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, applyTexts(v, saved, `${prefix}.${k}`)])) as T;
  return obj;
}

/** The site dictionary with the texts edited in the admin. */
export async function getDict(lang: Lang): Promise<Dict> {
  return applyTexts(dict(lang), (await getTextStore())[lang], "site");
}

/** A page's own texts (About, Visit) with the texts edited in the admin. */
export async function pageTexts<T>(group: string, texts: T, lang: Lang, sub?: string): Promise<T> {
  return applyTexts(texts, (await getTextStore())[lang], sub ? `${group}.${sub}` : group);
}

/** The groups shown in the admin, with a name for each. Pages register their texts here. */
export const GROUPS: { id: string; sl: string; en: string }[] = [
  { id: "site", sl: "Skupno (meni, gumbi, domača stran, trgovina, košarica …)", en: "Shared (menu, buttons, home, shop, cart …)" },
  { id: "about", sl: "O nas", en: "About" },
  { id: "visit", sl: "Obiščite nas", en: "Visit us" },
  { id: "hero", sl: "Domača stran: uvod (naslov in gumba)", en: "Home: opening (title and buttons)" },
  { id: "home", sl: "Domača stran (božič, Izarjev kotiček, sprehod v striparno)", en: "Home (Christmas, Izar's corner, walk into the shop)" },
  { id: "gifts", sl: "Ideje za darila", en: "Gift ideas" },
  { id: "cart", sl: "Košarica: priporočila", en: "Cart: suggestions" },
  { id: "shipping", sl: "Dostava in vračila", en: "Shipping and returns" },
  { id: "privacy", sl: "Zasebnost", en: "Privacy" },
];

/** The default texts of a group in one language (as written in the code). */
export async function defaultTexts(group: string, lang: Lang): Promise<unknown> {
  if (group === "site") return dict(lang);
  if (group === "about") return (await import("./content/about")).ABOUT[lang];
  if (group === "visit") return (await import("./content/visit")).VISIT[lang];
  if (group === "hero") return (await import("./content/hero")).HERO[lang];
  if (group === "home") return (await import("./content/home")).HOME[lang];
  if (group === "cart") return (await import("./content/home")).CART_PICKS[lang];
  if (group === "gifts") return (await import("./content/gifts")).GIFTS[lang];
  if (group === "privacy") return (await import("./content/privacy")).PRIVACY[lang];
  if (group === "shipping") { const m = await import("./content/shipping"); return { ...m.SHIPPING[lang], form: m.SHIPPING_FORM[lang] }; }
  return {};
}

/** Every text of the site in both languages, as shown now (defaults with the saved edits). For the on-page editor. */
export async function allTexts(): Promise<{ key: string; sl?: string; en?: string; check: { sl: boolean; en: boolean } }[]> {
  const store = await getTextStore();
  const out = [];
  for (const g of GROUPS) {
    const [s, e] = await Promise.all([defaultTexts(g.id, "sl"), defaultTexts(g.id, "en")]);
    const ds = new Map(leaves(s, g.id)), de = new Map(leaves(e, g.id));
    for (const k of new Set([...ds.keys(), ...de.keys()]))
      out.push({ key: k, sl: store.sl[k] ?? ds.get(k), en: store.en[k] ?? de.get(k), check: { sl: store.check.sl.includes(k), en: store.check.en.includes(k) } });
  }
  return out;
}

/** Saves one language of some texts (same rules as Admin → Texts): a text equal to the default is not stored,
 *  and the other language of each changed text is marked to check. */
export async function saveTextValues(lang: Lang, values: Record<string, string>) {
  const cur = await getTextStore();
  const other: Lang = lang === "sl" ? "en" : "sl";
  const store = { sl: { ...cur.sl }, en: { ...cur.en }, check: { en: new Set(cur.check.en), sl: new Set(cur.check.sl) } };
  const known = new Map((await allTexts()).map(t => [t.key, t]));
  for (const [k, raw] of Object.entries(values)) {
    const t = known.get(k);
    const v = raw.replace(/\r\n/g, "\n").trim().slice(0, 5000);
    if (!t || t[lang] === undefined || !v || v === t[lang]) continue;
    const group = k.split(".")[0];
    const def = new Map(leaves(await defaultTexts(group, lang), group)).get(k);
    if (v === def) delete store[lang][k]; else store[lang][k] = v;
    store.check[lang].delete(k);
    if (t[other] !== undefined) store.check[other].add(k);
  }
  const value = { sl: store.sl, en: store.en, check: { en: [...store.check.en], sl: [...store.check.sl] } };
  await sql`insert into settings values ('texts', ${sql.json(value)}) on conflict (key) do update set value = excluded.value`;
}
