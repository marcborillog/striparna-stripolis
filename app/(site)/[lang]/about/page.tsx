import Link from "next/link";
import { dict } from "@/lib/i18n";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";

export const dynamic = "force-dynamic";

export default async function About({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = dict(lang);
  return (
    <>
      <Header lang={lang} path="/about" state={state} announcement={announcement} active="about" />
      <main>
        <section className="split band">
          <div className="wrap">
            <h1>{t.aboutTitle}</h1>
            <div style={{ fontSize: 18 }}>
              <p>{t.about1}</p>
              <p>{t.about2}</p>
              <p>{t.about3}</p>
              <p style={{ marginTop: 28 }}><Link className="btn" href={`/${lang}/shop`}>{t.shopCta}</Link></p>
            </div>
          </div>
        </section>
        <section className="split band rule">
          <div className="wrap">
            <h2>{t.eventsTitle}</h2>
            <p className="big">{t.eventsText}</p>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
