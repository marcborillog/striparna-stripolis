import { staticMeta } from "@/lib/seo";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";

export const generateMetadata = staticMeta("/shipping",
  ["Dostava in vračila", "Prevzem v trgovini brezplačno, pošiljanje po Sloveniji za 4,50 €, v tujino glede na težo, vračilo v 14 dneh."],
  ["Shipping and returns", "Free pickup in the shop, €4.50 delivery in Slovenia, postage abroad by weight, returns within 14 days."]);

export const dynamic = "force-dynamic";

const TEXT = {
  sl: {
    title: "Dostava in vračila",
    blocks: [
      ["Prevzem v trgovini", "Brezplačno. Ko je naročilo pripravljeno, vam pišemo, nato ga prevzamete v Striparni Stripolis, Poljanska cesta 11, Ljubljana."],
      ["Pošiljanje po Sloveniji", "S Pošto Slovenije za 4,50 € na naročilo do 2 kg (to je skoraj vsako naročilo), 5,50 € do 5 kg, 11 € do 10 kg, 14,50 € do 20 kg in 19 € do 31,5 kg. Paket običajno oddamo v 1–3 delovnih dneh, dostava traja še 1–2 delovna dneva."],
      ["Pošiljanje v tujino", "S sledljivo pošiljko Pošte Slovenije. Poštnina je odvisna od države in teže paketa, v košarici jo vidite, preden plačate. Na primer za en strip (do 1 kg): v EU 10 €, drugod po Evropi 12,50 €, drugam po svetu 17 €. Za države zunaj EU lahko prejemnik plača carino ali DDV. Če vaše države ni na seznamu, nam pišite na info@striparnastripolis.com."],
      ["Vračila", "Spletni nakup lahko brez navedbe razloga vrnete v 14 dneh od prejema. Pišite nam na info@striparnastripolis.com, strip vrnite nepoškodovan, mi pa vam v 14 dneh vrnemo celotno kupnino. Stroške vračila krije kupec, razen če je strip poškodovan ali smo poslali napačnega."],
      ["Poškodovan ali napačen strip", "Pišite nam v 14 dneh, po možnosti s fotografijo. Strip zamenjamo ali vrnemo denar, poštnino krijemo mi."],
    ],
  },
  en: {
    title: "Shipping and returns",
    blocks: [
      ["Pickup in the shop", "Free. We email you when your order is ready, then you pick it up at Striparna Stripolis, Poljanska cesta 11, Ljubljana."],
      ["Delivery in Slovenia", "By Post Slovenia, €4.50 per order up to 2 kg (almost every order), €5.50 up to 5 kg, €11 up to 10 kg, €14.50 up to 20 kg and €19 up to 31.5 kg. We usually post it within 1–3 working days; delivery takes another 1–2 working days."],
      ["Delivery abroad", "By tracked Post Slovenia mail. Postage depends on the country and the weight of the parcel, and you see it in the cart before you pay. For example, for one comic (up to 1 kg): €10 in the EU, €12.50 elsewhere in Europe, €17 to the rest of the world. Outside the EU the recipient may have to pay customs or VAT. If your country isn't listed, email us at info@striparnastripolis.com."],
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
