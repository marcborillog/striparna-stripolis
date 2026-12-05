import { staticMeta } from "@/lib/seo";
import Link from "next/link";
import { dict } from "@/lib/i18n";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";

export const generateMetadata = staticMeta("/about", ["O nas", "Striparna Stripolis je specializirana trgovina s stripi v središču Ljubljane, ki jo vodi Zavod Stripolis, soorganizator festivala Tinta."], ["About us", "Striparna Stripolis is a specialist comic shop in central Ljubljana, run by Zavod Stripolis, co-organiser of the Tinta comics festival."]);

export const dynamic = "force-dynamic";

export default async function About({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = dict(lang);
  return (
    <>
      <Header lang={lang} path="/about" state={state} announcement={announcement} active="about" />
      <main>
        <section className="band">
          <div className="wrap visit" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 40 }}>
            <h1 style={{ maxWidth: "14ch" }}>{t.aboutTitle}</h1>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 40, alignItems: "start" }}>
              <div style={{ fontSize: 19 }}>
                <p>{t.about1}</p>
                <p>{t.about2}</p>
                <p>{t.about3}</p>
                <p style={{ marginTop: 24 }}><Link className="btn" href={`/${lang}/shop`}>{t.shopCta} →</Link></p>
              </div>
              <div className="scene photo"><img src="/img/tienda-estanterias.jpg" alt={lang === "sl" ? "Police s stripi v Striparni Stripolis" : "Comic shelves at Striparna Stripolis"} /></div>
            </div>
          </div>
        </section>
        <section className="ask band">
          <div className="wrap">
            <h2>{t.eventsTitle}</h2>
            <p style={{ fontSize: 19 }}>{t.eventsText}</p>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
