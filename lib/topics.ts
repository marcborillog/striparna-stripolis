import type { Product } from "@/lib/types";

// Landing pages for what people search for ("manga Ljubljana", "slovenski stripi", "stripi za otroke").
// Same path in both languages, so hreflang pairs them.
const MANGAKA = ["otomo", "tezuka", "junji ito", "urasawa", "taniguchi", "miyazaki", "toriyama", "eiichiro oda", "inoue", "kishimoto", "mizuki", "tsutsui", "inio asano", "taiyo matsumoto", "fujimoto", "isayama", "kentaro miura", "rumiko takahashi", "yusuke murata", "tite kubo", "naoki", "hagio", "tsuge", "kago", "suehiro maruo", "jiro"];
export const isManga = (p: Product) => MANGAKA.some(m => p.author.toLowerCase().includes(m));

export type Topic = { path: string; match: (p: Product) => boolean; sl: [string, string, string]; en: [string, string, string] };
// [h1 / title, meta description, intro paragraph]
export const TOPICS: Record<string, Topic> = {
  manga: {
    path: "manga", match: isManga,
    sl: ["Manga v Ljubljani", "Manga na Poljanski 11 v Ljubljani: Akira, Junji Ito, Tezuka in drugi. Rezervirajte na spletu, prevzemite v trgovini.",
      "Japonski stripi, ki jih imamo na polici: od klasik Osamuja Tezuke in Akire Katsuhira Otoma do grozljivk Junjija Ita. Rezervirajte na spletu in prevzemite v Striparni Stripolis, ali pa pridite pobrskat. Česar nimamo, naročimo."],
    en: ["Manga in Ljubljana", "Manga at Poljanska 11, Ljubljana: Akira, Junji Ito, Tezuka and more. Reserve online, pick up in the shop.",
      "The Japanese comics on our shelf: from Osamu Tezuka's classics and Katsuhiro Otomo's Akira to Junji Ito's horror. Reserve online and pick up at Striparna Stripolis, or come and browse. Whatever we don't have, we order."],
  },
  "slovenski-stripi": {
    path: "slovenski-stripi", match: p => p.lang === "sl" && p.kind !== "merch",
    sl: ["Stripi v slovenščini", "Slovenski stripi in prevodi v slovenščino v Striparni Stripolis v Ljubljani. Rezervirajte na spletu, prevzemite na Poljanski 11.",
      "Domači avtorji in najboljši tuji stripi v slovenskem prevodu. Kot soorganizatorji festivala Tinta slovenski strip dobro poznamo, zato vam z veseljem svetujemo. Rezervirajte na spletu in prevzemite na Poljanski 11."],
    en: ["Comics in Slovenian", "Slovenian comics and comics translated into Slovenian at Striparna Stripolis, Ljubljana. Reserve online, pick up at Poljanska 11.",
      "Slovenian authors and the best international comics in Slovenian translation. As co-organisers of the Tinta festival we know the local scene well and are happy to recommend. Reserve online and pick up at Poljanska 11."],
  },
  "za-otroke": {
    path: "za-otroke", match: p => p.kind === "kids",
    sl: ["Stripi za otroke", "Stripi za otroke in mlade bralce v Striparni Stripolis v Ljubljani. Darilo, ki ga bodo prebrali večkrat.",
      "Stripi, ob katerih se otroci zaljubijo v branje. Ne veste, kaj izbrati? Pridite na Poljansko 11 in vam svetujemo glede na starost in okus."],
    en: ["Comics for kids", "Comics for kids and young readers at Striparna Stripolis, Ljubljana. A gift they'll read more than once.",
      "Comics that make kids fall in love with reading. Not sure what to pick? Come to Poljanska 11 and we'll help you choose by age and taste."],
  },
};

export const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** First credited person of a comic ("Alan Moore, Dave Gibbons" → "Alan Moore"). */
export const mainAuthor = (p: Product) => p.author.split(/\s*(?:,|&| in | and )\s*/)[0]?.trim() || "";
/** Authors with at least 3 comics on the website get their own page. */
export function authorPages(products: Product[]) {
  const by = new Map<string, { name: string; items: Product[] }>();
  for (const p of products) {
    const name = mainAuthor(p);
    if (!name || p.kind === "merch") continue;
    const k = slugify(name);
    by.set(k, { name, items: [...(by.get(k)?.items || []), p] });
  }
  return new Map([...by].filter(([, v]) => v.items.length >= 3));
}
