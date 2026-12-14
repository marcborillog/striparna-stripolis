import { getDict } from "@/lib/texts";
import Link from "next/link";
import type { Lang } from "@/lib/types";
import { dict } from "@/lib/i18n";
import { LogoWord } from "./LogoWord";
import { TopNav } from "./TopNav";
import { NewsletterForm } from "./forms";
import type { OpenState } from "@/lib/data";
import type { Hours } from "@/lib/types";
import { SHOW_HOURS } from "@/lib/site";
import { hoursGroups } from "@/lib/hours";

export function statusText(lang: Lang, s: OpenState) {
  const t = dict(lang);
  if (s.open) return t.openNow(s.until!);
  if (s.next) {
    const day = s.next.offset === 0 ? t.today : s.next.offset === 1 ? t.tomorrow : t.days[s.next.dow].toLowerCase();
    return `${t.closedNow} · ${t.opensAt(day, s.next.opens)}`;
  }
  return t.closedNow;
}

// Same menu as the home top on every page, on a dark bar, no top strip (Marc, 12 Dec).
export function Header({ lang, path, active }: { lang: Lang; path: string; state?: OpenState; announcement?: string; active?: string }) {
  return <div className="site-top"><TopNav lang={lang} path={path} active={active} /></div>;
}

export async function Footer({ lang, hours }: { lang: Lang; hours: Hours[] }) {
  const t = await getDict(lang);
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="cols no-hours">
          <div>
            <LogoWord className="foot-logo" />
            <p>Striparna Stripolis · {t.address}</p>
            <p><a href="https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana">{t.directions} →</a></p>
            {/* Opening hours under Get directions (Marc, 12 Dec) */}
            {SHOW_HOURS && hours.length > 0 && <div className="foot-hours">
              <h3>{t.hoursTitle}</h3>
              {hoursGroups(hours, t.daysShort, t.closed).map(([d, x]) => <p key={d}><b>{d}</b> {x}</p>)}
            </div>}
          </div>
          <div>
            <h3>{t.contact}</h3>
            <p>041 971 641</p>
            <p><a href="mailto:info@striparnastripolis.com">info@striparnastripolis.com</a></p>
            <p><a href={`/${lang}/shipping`}>{lang === "en" ? "Shipping and returns" : "Dostava in vračila"}</a></p>
            <p><a href={`/${lang}/privacy`}>{lang === "en" ? "Privacy" : "Zasebnost"}</a></p>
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
      </div>
    </footer>
  );
}
