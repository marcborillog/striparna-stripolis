import { getDict } from "@/lib/texts";
import { coverSrc } from "@/lib/covers";
import Link from "next/link";
import type { Lang } from "@/lib/types";
import { TopNav } from "./TopNav";

// Home top (Marc, 12 Dec, design "B2a"): a tilted wall of covers whose rows slide in alternating directions,
// a pink tape with the headline across it, and the menu over the wall. Only on the home page.
const size = (src: string, w: number) => coverSrc(src, w >= 800 ? 800 : 400);

const TEXT = {
  sl: {
    title: "Ljubljanski dom neodvisnega stripa",
    // Marc, 12 Dec (Slovene: my translation, for Izar to check)
    sub: "Neodvisna striparna, ustvarjalni studio in kulturno središče v srcu Ljubljane.",
    text: "Prostor, kjer odkrivaš nove zgodbe, spoznavaš umetnike, izmenjuješ ideje in postaneš del ustvarjalne skupnosti.",
    shop: "Razišči trgovino", about: "Obiščite nas",
  },
  en: {
    title: "Ljubljana's home for independent comics",
    // Marc, 12 Dec
    sub: "An independent comic book shop, creative studio and cultural hub in the heart of Ljubljana.",
    text: "A place to discover new stories, meet artists, exchange ideas and be part of a creative community.",
    shop: "Explore the shop", about: "Visit us",
  },
};

export async function HeroWall({ lang, covers }: { lang: Lang; covers: string[] }) {
  const t = await getDict(lang);
  const x = TEXT[lang === "en" ? "en" : "sl"];
  const n = 12;
  // Six rows, each a different slice of the covers, written twice so the loop has no seam.
  const rows = covers.length ? [0, 5, 9, 3, 7, 11].map(k => Array.from({ length: n }, (_, i) => covers[(k * 3 + i) % covers.length])) : [];
  return (
    <section className="hw">
      <div className="hw-wall" aria-hidden="true">
        {rows.map((r, i) => (
          <div key={i} className={`hw-row ${i % 2 ? "l" : "r"}`}>
            {[...r, ...r].map((src, j) => <img key={j} src={size(src, 300)} alt="" loading={j < 10 ? "eager" : "lazy"} decoding="async" />)}
          </div>
        ))}
      </div>
      <div className="hw-shade" />
      <TopNav lang={lang} />
      <div className="hw-tape"><h1>{x.title}</h1></div>
      <div className="hw-foot">
        <div className="hw-copy">
          <p className="hw-sub">{x.sub}</p>
          <p className="hw-text">{x.text}</p>
        </div>
        <div className="hw-ctas">
          <Link className="hw-btn pink" href={`/${lang}/shop`}>{x.shop} →</Link>
          <Link className="hw-btn paper" href={`/${lang}/visit`}>{x.about} →</Link>
        </div>
      </div>
    </section>
  );
}
