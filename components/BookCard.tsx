import { getDict } from "@/lib/texts";
import { isSigned } from "@/lib/signed";
import Link from "next/link";
import type { Lang, Product } from "@/lib/types";
import { euro } from "@/lib/format";
import { Cover } from "./Cover";
import { teaser } from "./ProductCard";

// Card colours (background, text) in the site palette; picked in turn so neighbours differ.
const TONES = ["orange", "sand", "deep", "olive", "paper", "rust"] as const;

/** Big colour card for carousels: cover in a rounded frame, small tags, large title, one-line teaser. */
export async function BookCard({ p, lang, i }: { p: Product; lang: Lang; i: number }) {
  const t = await getDict(lang);
  const desc = lang === "en" ? p.description_en || p.description_sl : p.description_sl || p.description_en;
  const tags = [
    p.lang === "sl" ? (lang === "sl" ? "Slovensko" : "Slovenian") : p.lang === "en" ? (lang === "sl" ? "Angleško" : "English") : "",
    p.kind === "kids" ? t.filters.kids : "",
    p.badge && p.badge !== "new" ? t.badges[p.badge] : "",
    p.badge !== "signed" && isSigned(p) ? t.badges.signed : "",
  ].filter(Boolean);
  return (
    <Link href={`/${lang}/shop/${p.slug}`} className={`bcard tone-${TONES[i % TONES.length]}`} style={{ ["--tilt" as string]: `${[-2, 1.5, -1, 2.2, -1.6, 1][i % 6]}deg` }}>
      <div className="bcard-cover">
        {p.badge === "new" && <span className="bcard-flag">{t.badges.new}</span>}
        <Cover src={p.image_url} title={p.title} author={p.author} />
      </div>
      {tags.length > 0 && <div className="bcard-tags">{tags.map(x => <span key={x}>{x}</span>)}</div>}
      <h3>{p.title}</h3>
      <p>{desc ? teaser(desc, 160) : ""}</p>
      <div className="bcard-foot">
        <span className="bcard-author">{p.author}</span>
        <b className="bcard-price">{euro(p.price_cents, lang)}</b>
      </div>
    </Link>
  );
}
