import { getDict } from "@/lib/texts";
import Link from "next/link";
import type { Lang, Product } from "@/lib/types";
import { euro } from "@/lib/format";
import { Cover } from "./Cover";
import { isSigned } from "@/lib/signed";

export async function ProductCard({ p, lang }: { p: Product; lang: Lang }) {
  const t = await getDict(lang);
  return (
    <Link href={`/${lang}/shop/${p.slug}`} className="card">
      <Cover src={p.image_url} title={p.title} author={p.author} badge={p.badge} badgeLabel={t.badges[p.badge]} signedLabel={isSigned(p) ? t.badges.signed : undefined} />
      <div>
        <div className="who">{p.author}</div>
        <div className="ttl">{p.title}{formatTag(p, lang) && <span className="fmt">{formatTag(p, lang)}</span>}</div>
      </div>
      <div className="row">
        <span className="stock-note">{p.stock <= 0 ? t.soldOut : p.stock === 1 ? t.lastCopy : p.stock <= 3 ? t.fewLeft(p.stock) : ""}</span>
        <span className="price">{euro(p.price_cents, lang)}</span>
      </div>
    </Link>
  );
}

/** First sentence (or ~140 chars) of a description, for teasers. */
export function teaser(text: string, max = 150) {
  const first = text.split(/(?<=[.!?])\s/)[0] || text;
  const s = first.length > max ? text.slice(0, max).replace(/\s+\S*$/, "") + " …" : first;
  return s;
}

/** Small label so nobody buys vol. 3 thinking it's the whole story (unless the title already says so). */
export function formatTag(p: { format?: string | null; volume?: number | null; title: string }, lang: Lang): string {
  const sl = lang === "sl";
  if (p.format === "complete") return sl ? "Integral" : "Complete";
  if (p.format === "boxset") return sl ? "Komplet" : "Box set";
  if (p.volume && !/\b(vol|volume|book|knjiga|zvezek|#)\.?\s*\d/i.test(p.title)) return p.format === "issue" ? `#${p.volume}` : `${sl ? "Zv." : "Vol."} ${p.volume}`;
  return "";
}
