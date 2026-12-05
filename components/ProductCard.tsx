import Link from "next/link";
import type { Lang, Product } from "@/lib/types";
import { dict } from "@/lib/i18n";
import { euro } from "@/lib/format";
import { Cover } from "./Cover";

export function ProductCard({ p, lang }: { p: Product; lang: Lang }) {
  const t = dict(lang);
  return (
    <Link href={`/${lang}/shop/${p.slug}`} className="card">
      <Cover src={p.image_url} title={p.title} author={p.author} badge={p.badge} badgeLabel={t.badges[p.badge]} />
      <div>
        <div className="who">{p.author}</div>
        <div className="ttl">{p.title}</div>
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
