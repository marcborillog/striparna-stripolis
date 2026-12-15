import { PRIVACY } from "@/lib/content/privacy";
import { pageTexts } from "@/lib/texts";
import { staticMeta } from "@/lib/seo";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";

export const generateMetadata = staticMeta("/privacy",
  ["Varstvo osebnih podatkov", "Katere osebne podatke zbira Striparna Stripolis, zakaj, kako dolgo jih hranimo in kakšne so tvoje pravice."],
  ["Privacy policy", "What personal data Striparna Stripolis collects, why, how long we keep it and what your rights are."]);

export const dynamic = "force-dynamic";

// Describes only what the website really does (orders, Stripe, Zoho mail, newsletter, comic requests; no ad cookies; visit counts with cookieless Cloudflare Web Analytics).

export default async function Privacy({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = await pageTexts("privacy", PRIVACY[lang === "en" ? "en" : "sl"], lang);
  return (
    <>
      <Header lang={lang} path="/privacy" state={state} announcement={announcement} />
      <main>
        <section className="band">
          <div className="wrap" style={{ maxWidth: 760 }}>
            <h1>{t.title}</h1>
            {t.blocks.map(([h, p]) => (
              <div key={h} style={{ marginTop: 28 }}>
                <h3 style={{ marginBottom: 6 }}>{h}</h3>
                <p style={{ fontSize: 18 }}>{p}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
