import { SHIPPING, SHIPPING_FORM } from "@/lib/content/shipping";
import { pageTexts } from "@/lib/texts";
import { staticMeta } from "@/lib/seo";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";

export const generateMetadata = staticMeta("/shipping",
  ["Dostava in vračila", "Prevzem v trgovini brezplačno, pošiljanje po Sloveniji za 4,50 €, v tujino glede na težo, odstop od spletnega nakupa v 14 dneh."],
  ["Shipping and returns", "Free pickup in the shop, €4.50 delivery in Slovenia, postage abroad by weight, 14 days to return an online purchase."]);

export const dynamic = "force-dynamic";

// Model withdrawal form (EU Consumer Rights Directive, Annex I(B); the same content as Slovenia's form Obr. OP).


export default async function Shipping({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = await pageTexts("shipping", SHIPPING[lang === "en" ? "en" : "sl"], lang);
  const form = await pageTexts("shipping", SHIPPING_FORM[lang === "en" ? "en" : "sl"], lang, "form");
  return (
    <>
      <Header lang={lang} path="/shipping" state={state} announcement={announcement} />
      <main>
        <section className="band">
          <div className="wrap" style={{ maxWidth: 760 }}>
            <h1>{t.title}</h1>
            {t.blocks.map(([h, p], i) => (
              <div key={h} id={i === 3 ? "returns" : undefined} style={{ marginTop: 28 }}>
                <h3 style={{ marginBottom: 6 }}>{h}</h3>
                <p style={{ fontSize: 18 }}>{p}</p>
              </div>
            ))}
            <div id="withdrawal-form" style={{ marginTop: 36 }}>
              <h3 style={{ marginBottom: 6 }}>{form.h}</h3>
              <p className="muted">{form.lead}</p>
              <pre style={{ whiteSpace: "pre-wrap", font: "inherit", fontSize: 16, background: "var(--card)", border: "1.5px solid var(--ink)", padding: 18, marginTop: 10 }}>{form.body}</pre>
            </div>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
