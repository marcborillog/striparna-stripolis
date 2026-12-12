import Link from "next/link";
import type { Lang } from "@/lib/types";
import { dict } from "@/lib/i18n";
import { LogoWord } from "./LogoWord";
import { CartCount } from "./cart";

// Home top (Marc, 12 Dec, design "B2a"): a tilted wall of covers whose rows slide in alternating directions,
// a pink tape with the headline across it, and the menu over the wall. Only on the home page.
const size = (src: string, w: number) => (src.startsWith("/img/p/") ? `${src}${src.includes("?") ? "&" : "?"}w=${w}` : src);

const TEXT = {
  sl: {
    title: "Ljubljanski dom neodvisnega stripa",
    // Marc, 12 Dec (Slovene: my translation, for Izar to check)
    sub: "Neodvisna striparna, ustvarjalni studio in kulturno središče v srcu Ljubljane.",
    text: "Prostor, kjer odkrivaš nove zgodbe, spoznavaš umetnike, izmenjuješ ideje in postaneš del ustvarjalne skupnosti.",
    shop: "Razišči trgovino", about: "O nas", giftsNav: "Darila", menu: "Meni",
  },
  en: {
    title: "Ljubljana's home for independent comics",
    // Marc, 12 Dec
    sub: "An independent comic book shop, creative studio and cultural hub in the heart of Ljubljana.",
    text: "A place to discover new stories, meet artists, exchange ideas and be part of a creative community.",
    shop: "Explore the shop", about: "About us", giftsNav: "Gifts", menu: "Menu",
  },
};

export function HeroWall({ lang, covers }: { lang: Lang; covers: string[] }) {
  const t = dict(lang);
  const x = TEXT[lang === "en" ? "en" : "sl"];
  const n = 12;
  // Six rows, each a different slice of the covers, written twice so the loop has no seam.
  const rows = covers.length ? [0, 5, 9, 3, 7, 11].map(k => Array.from({ length: n }, (_, i) => covers[(k * 3 + i) % covers.length])) : [];
  const nav = (
    <>
      <Link href={`/${lang}/shop`}>{t.nav.shop}</Link>
      <Link href={`/${lang}/darila`}>{x.giftsNav}</Link>
      <Link href={`/${lang}/about`}>{t.nav.about}</Link>
      <Link href={`/${lang}/visit`}>{t.nav.visit}</Link>
      <span className="hw-langs">
        <Link href="/sl" aria-current={lang === "sl" ? "true" : undefined} hrefLang="sl">SL</Link>
        <Link href="/en" aria-current={lang === "en" ? "true" : undefined} hrefLang="en">EN</Link>
      </span>
    </>
  );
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
      <header className="hw-top">
        <Link href={`/${lang}`} className="hw-logo" aria-label="Striparna Stripolis"><LogoWord /></Link>
        <nav className="hw-nav" aria-label="Main">
          {nav}
          <Link href={`/${lang}/cart`} className="hw-cart">{t.nav.cart}<CartCount /></Link>
        </nav>
        <div className="hw-mob">
          <Link href={`/${lang}/cart`} className="hw-cart" aria-label={t.nav.cart}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 8h14l-1.5 12h-11z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
            <CartCount />
          </Link>
          <details className="hw-menu">
            <summary aria-label={x.menu}><svg width="20" height="14" viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M0 1h20M0 7h20M0 13h20" /></svg></summary>
            <nav aria-label="Main">{nav}</nav>
          </details>
        </div>
      </header>
      <div className="hw-tape"><h1>{x.title}</h1></div>
      <div className="hw-foot">
        <div className="hw-copy">
          <p className="hw-sub">{x.sub}</p>
          <p className="hw-text">{x.text}</p>
        </div>
        <div className="hw-ctas">
          <Link className="hw-btn pink" href={`/${lang}/shop`}>{x.shop} →</Link>
          <Link className="hw-btn paper" href={`/${lang}/about`}>{x.about} →</Link>
        </div>
      </div>
    </section>
  );
}
