import { staticMeta } from "@/lib/seo";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";

export const generateMetadata = staticMeta("/shipping",
  ["Dostava in vračila", "Prevzem v trgovini brezplačno, pošiljanje s Pošto Slovenije za 4,50 €, vračilo v 14 dneh."],
  ["Shipping and returns", "Free pickup in the shop, Post Slovenia delivery for €4.50, returns within 14 days."]);

export const dynamic = "force-dynamic";

const TEXT = {
  sl: {
    title: "Dostava in vračila",
    blocks: [
      ["Prevzem v trgovini", "Brezplačno. Ko je naročilo pripravljeno, vam pišemo, nato ga prevzamete v Striparni Stripolis, Poljanska cesta 11, Ljubljana."],
      ["Pošiljanje po Sloveniji", "S Pošto Slovenije za 4,50 € na naročilo. Paket običajno oddamo v 1–3 delovnih dneh, dostava traja še 1–2 delovna dneva."],
      ["Pošiljanje v tujino", "Pišite nam na info@striparnastripolis.com in vam sporočimo ceno poštnine."],
      ["Vračila", "Spletni nakup lahko brez navedbe razloga vrnete v 14 dneh od prejema. Pišite nam na info@striparnastripolis.com, strip vrnite nepoškodovan, mi pa vam v 14 dneh vrnemo celotno kupnino. Stroške vračila krije kupec, razen če je strip poškodovan ali smo poslali napačnega."],
      ["Poškodovan ali napačen strip", "Pišite nam v 14 dneh, po možnosti s fotografijo. Strip zamenjamo ali vrnemo denar, poštnino krijemo mi."],
    ],
  },
  en: {
    title: "Shipping and returns",
    blocks: [
      ["Pickup in the shop", "Free. We email you when your order is ready, then you pick it up at Striparna Stripolis, Poljanska cesta 11, Ljubljana."],
      ["Delivery in Slovenia", "By Post Slovenia, €4.50 per order. We usually post it within 1–3 working days; delivery takes another 1–2 working days."],
      ["Delivery abroad", "Email us at info@striparnastripolis.com and we'll tell you the postage."],
      ["Returns", "You can return an online purchase within 14 days of receiving it, without giving a reason. Email info@striparnastripolis.com, send the comic back undamaged, and we refund the full price within 14 days. Return postage is paid by the buyer, unless the comic is damaged or we sent the wrong one."],
      ["Damaged or wrong comic", "Email us within 14 days, ideally with a photo. We replace it or refund you, and we pay the postage."],
    ],
  },
};

export default async function Shipping({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = lang === "en" ? TEXT.en : TEXT.sl;
  return (
    <>
      <Header lang={lang} path="/shipping" state={state} announcement={announcement} />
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
