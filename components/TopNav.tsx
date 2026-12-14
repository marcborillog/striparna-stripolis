import { getDict } from "@/lib/texts";
import Link from "next/link";
import type { Lang } from "@/lib/types";
import { LogoWord } from "./LogoWord";
import { CartCount } from "./cart";

// One menu for the whole site (Marc, 12 Dec): the home top's menu, also on every other page (on a dark bar there).
export async function TopNav({ lang, path = "", active }: { lang: Lang; path?: string; active?: string }) {
  const t = await getDict(lang);
  const en = lang === "en";
  const cur = (k: string) => (active === k ? "page" : undefined);
  const nav = (
    <>
      {/* Menu (Marc, 12 Dec): Shop, Visit us, About (+ Cart). Later an "Events" page goes between Shop and Visit us. */}
      <Link href={`/${lang}/shop`} aria-current={cur("shop") || cur("gifts")}>{t.nav.shop}</Link>
      <Link href={`/${lang}/visit`} aria-current={cur("visit")}>{en ? "Visit us" : "Obiščite nas"}</Link>
      <Link href={`/${lang}/about`} aria-current={cur("about")}>{t.nav.about}</Link>
      <span className="hw-langs">
        <Link href={`/sl${path}`} aria-current={lang === "sl" ? "true" : undefined} hrefLang="sl">SL</Link>
        <Link href={`/en${path}`} aria-current={lang === "en" ? "true" : undefined} hrefLang="en">EN</Link>
      </span>
    </>
  );
  return (
    <header className="hw-top">
      <Link href={`/${lang}`} className="hw-logo" aria-label="Striparna Stripolis"><LogoWord /></Link>
      <nav className="hw-nav" aria-label="Main">
        {nav}
        <Link href={`/${lang}/cart`} className="hw-cart" aria-current={cur("cart")}>{t.nav.cart}<CartCount /></Link>
      </nav>
      <div className="hw-mob">
        <Link href={`/${lang}/cart`} className="hw-cart" aria-label={t.nav.cart}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 8h14l-1.5 12h-11z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
          <CartCount />
        </Link>
        <details className="hw-menu">
          <summary aria-label={en ? "Menu" : "Meni"}><svg width="20" height="14" viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M0 1h20M0 7h20M0 13h20" /></svg></summary>
          <nav aria-label="Main">{nav}</nav>
        </details>
      </div>
    </header>
  );
}
