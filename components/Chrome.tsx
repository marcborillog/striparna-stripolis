import Link from "next/link";
import type { Lang } from "@/lib/types";
import { dict } from "@/lib/i18n";
import { LogoWord } from "./LogoWord";
import { CartCount } from "./cart";
import { NewsletterForm } from "./forms";
import type { OpenState } from "@/lib/data";
import type { Hours } from "@/lib/types";
import { SHOW_HOURS } from "@/lib/site";

export function statusText(lang: Lang, s: OpenState) {
  const t = dict(lang);
  if (s.open) return t.openNow(s.until!);
  if (s.next) {
    const day = s.next.offset === 0 ? t.today : s.next.offset === 1 ? t.tomorrow : t.days[s.next.dow].toLowerCase();
    return `${t.closedNow} · ${t.opensAt(day, s.next.opens)}`;
  }
  return t.closedNow;
}

export function Header({ lang, path, state, announcement, active }: { lang: Lang; path: string; state: OpenState; announcement: string; active?: string }) {
  const t = dict(lang);
  return (
    <>
      <div className="topbar">
        <div className="wrap">
          <span>{SHOW_HOURS && <><span className={`dot ${state.open ? "on" : ""}`} />{statusText(lang, state)} · </>}Poljanska cesta 11, Ljubljana</span>
          {SHOW_HOURS && announcement && <span className="ann">{announcement}</span>}
        </div>
      </div>
      <header className="header">
        <div className="wrap">
          <Link href={`/${lang}`} className="brand" aria-label="Striparna Stripolis">
            <LogoWord />
            <span><span>Striparna</span><span>Ljubljana</span></span>
          </Link>
          <nav className="nav" aria-label="Main">
            <Link href={`/${lang}/shop`} aria-current={active === "shop" ? "page" : undefined}>{t.nav.shop}</Link>
            <Link href={`/${lang}/about`} aria-current={active === "about" ? "page" : undefined}>{t.nav.about}</Link>
            <Link href={`/${lang}/visit`} aria-current={active === "visit" ? "page" : undefined}>{t.nav.visit}</Link>
            <Link href={`/${lang}/cart`} className="cart">{t.nav.cart}<CartCount /></Link>
            <span className="langs">
              <Link href={`/sl${path}`} aria-current={lang === "sl" ? "true" : undefined} hrefLang="sl">SL</Link>
              <Link href={`/en${path}`} aria-current={lang === "en" ? "true" : undefined} hrefLang="en">EN</Link>
            </span>
          </nav>
        </div>
      </header>
    </>
  );
}

export function Footer({ lang, hours }: { lang: Lang; hours: Hours[] }) {
  const t = dict(lang);
  return (
    <footer className="footer">
      <div className="wrap">
        <div className={SHOW_HOURS ? "cols" : "cols no-hours"}>
          <div>
            <LogoWord className="foot-logo" />
            <p>Striparna Stripolis · {t.address}</p>
            <p><a href="https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana">{t.directions} →</a></p>
          </div>
          {SHOW_HOURS && <div>
            <h3>{t.hoursTitle}</h3>
            {hours.map(h => (
              <p key={h.dow}>{t.daysShort[h.dow]} {h.is_open ? `${h.opens}–${h.closes}` : t.closed}</p>
            ))}
          </div>}
          <div>
            <h3>{t.contact}</h3>
            <p>041 971 641</p>
            <p><a href="mailto:info@striparnastripolis.com">info@striparnastripolis.com</a></p>
            <p><a href={`/${lang}/shipping`}>{lang === "en" ? "Shipping and returns" : "Dostava in vračila"}</a></p>
            <p><a href={`/${lang}/darila`}>{lang === "en" ? "Gift ideas" : "Ideje za darila"}</a> · <a href={`/${lang}/privacy`}>{lang === "en" ? "Privacy" : "Zasebnost"}</a></p>
            <p><a href="https://www.instagram.com/striparnastripolis">Instagram</a> · <a href="https://www.facebook.com/striparnastripolis">Facebook</a></p>
          </div>
          <div>
            <h3>{t.newsletterTitle}</h3>
            <NewsletterForm lang={lang} t={{ email: t.email, send: t.newsletterSend, ok: t.newsletterOk }} />
          </div>
        </div>
        <div className="base">
          <span>{t.footerNote}</span>
          <span>Poljanska 11 · Ljubljana</span>
        </div>
        {/* Who sells (the law on e-commerce asks for name, registered office and numbers on the site). */}
        <p className="small legal">{lang === "en"
          ? "Zavod Stripolis, registered office Ziherlova ulica 6, 1000 Ljubljana · registration no. 6709842000 · tax no. 12354520"
          : "Zavod Stripolis, sedež Ziherlova ulica 6, 1000 Ljubljana · matična številka 6709842000 · davčna številka 12354520"}</p>
      </div>
    </footer>
  );
}
