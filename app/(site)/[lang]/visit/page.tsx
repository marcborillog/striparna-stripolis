import { staticMeta } from "@/lib/seo";
import { dict } from "@/lib/i18n";
import { pageBase } from "@/lib/page";
import { Header, Footer, statusText } from "@/components/Chrome";
import { RequestForm } from "@/components/forms";

export const generateMetadata = staticMeta("/visit", ["Obiščite nas: Poljanska 11, Ljubljana", "Striparna Stripolis, Poljanska cesta 11, Ljubljana. Odprto pon–pet 9–15, sob 10–18. Kako do nas, telefon in odpiralni čas."], ["Visit us: Poljanska 11, Ljubljana", "Striparna Stripolis, Poljanska cesta 11, Ljubljana. Open Mon–Fri 9–15, Sat 10–18. How to find us, phone and opening hours."]);

export const dynamic = "force-dynamic";

export default async function Visit({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, closures, today, announcement } = await pageBase(params);
  const t = dict(lang);
  return (
    <>
      <Header lang={lang} path="/visit" state={state} announcement={announcement} active="visit" />
      <main>
        <section className="visit band">
          <div className="wrap">
            <div>
              <h1>{t.visitTitle}</h1>
              <p style={{ marginTop: 16, fontSize: 19 }}>{t.visitText}</p>
              <p className="addr">{t.address}</p>
              <p><a className="link-arrow" href="https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana">{t.directions} →</a></p>
              <p style={{ marginTop: 24, fontWeight: 700 }}><span className={`dot ${state.open ? "on" : ""}`} />{statusText(lang, state)}</p>
              <ul className="hours">
                {hours.map(h => (
                  <li key={h.dow} className={h.dow === today.dow ? "today" : ""}>
                    <span>{t.days[h.dow]}{h.dow === 5 && h.is_open && <span className="new">{t.badges.new}</span>}</span>
                    <span className="t">{h.is_open ? `${h.opens}–${h.closes}` : t.closed}</span>
                    <span className="who"></span>
                  </li>
                ))}
              </ul>
              {closures.length > 0 && (
                <p className="muted small" style={{ marginTop: 12 }}>{closures.map(c => `${c.day.split("-").reverse().join(". ")}: ${t.closed}${c.note ? ` (${c.note})` : ""}`).join(" · ")}</p>
              )}
              <h3 style={{ margin: "32px 0 8px" }}>{t.contact}</h3>
              <p>041 971 641 · <a href="mailto:stripolislovenija@gmail.com">stripolislovenija@gmail.com</a></p>
            </div>
            <figure className="loc-photo" style={{ position: "sticky", top: 100 }}><img src="/img/tienda-estanterias.jpg" alt={lang === "sl" ? "Police s stripi v Striparni Stripolis" : "Comic shelves at Striparna Stripolis"} /><figcaption><span className="eyebrow">Poljanska 11</span><b>Striparna Stripolis</b></figcaption></figure>
          </div>
        </section>
        <section className="ask band">
          <div className="wrap">
            <div><h2>{t.requestTitle}</h2><p style={{ marginTop: 14 }}>{t.requestText}</p></div>
            <RequestForm t={{ what: t.requestWhat, contact: t.requestContact, send: t.requestSend, ok: t.requestOk }} />
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
