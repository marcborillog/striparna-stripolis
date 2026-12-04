import { dict } from "@/lib/i18n";
import { pageBase } from "@/lib/page";
import { Header, Footer, statusText } from "@/components/Chrome";
import { RequestForm } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function Visit({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, closures, today, announcement } = await pageBase(params);
  const t = dict(lang);
  return (
    <>
      <Header lang={lang} path="/visit" state={state} announcement={announcement} active="visit" />
      <main>
        <section className="split band">
          <div className="wrap">
            <div>
              <h1>{t.visitTitle}</h1>
              <p className="big" style={{ marginTop: 16, fontSize: 18, color: "var(--soft)" }}>{t.visitText}</p>
              <p className="addr" style={{ marginTop: 28 }}>{t.address}</p>
              <p><a className="link-arrow" href="https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana">{t.directions}</a></p>
              <h3 style={{ margin: "36px 0 8px" }}>{t.contact}</h3>
              <p className="muted">041 971 641<br /><a href="mailto:stripolislovenija@gmail.com">stripolislovenija@gmail.com</a></p>
            </div>
            <div>
              <h3 style={{ marginBottom: 6 }}>{t.hoursTitle}</h3>
              <p className="status"><span className={`dot ${state.open ? "on" : ""}`} />{statusText(lang, state)}</p>
              <ul className="hours">
                {hours.map(h => (
                  <li key={h.dow} className={h.dow === today.dow ? "today" : ""}>
                    <span>{t.days[h.dow]}{h.dow === 5 && h.is_open && <span className="new">{t.badges.new}</span>}</span>
                    <span className="t">{h.is_open ? `${h.opens}–${h.closes}` : t.closed}</span>
                  </li>
                ))}
              </ul>
              {closures.length > 0 && (
                <p className="muted small" style={{ marginTop: 12 }}>{closures.map(c => `${c.day.split("-").reverse().join(". ")}: ${t.closed}${c.note ? ` (${c.note})` : ""}`).join(" · ")}</p>
              )}
            </div>
          </div>
        </section>
        <section className="split band rule">
          <div className="wrap">
            <div><h2>{t.requestTitle}</h2><p className="big" style={{ marginTop: 14 }}>{t.requestText}</p></div>
            <div style={{ alignSelf: "center" }}><RequestForm t={{ what: t.requestWhat, contact: t.requestContact, send: t.requestSend, ok: t.requestOk }} /></div>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
