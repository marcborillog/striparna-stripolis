import { staticMeta } from "@/lib/seo";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";

export const generateMetadata = staticMeta("/shipping",
  ["Dostava in vračila", "Prevzem v trgovini brezplačno, pošiljanje po Sloveniji za 4,50 €, v tujino glede na težo, odstop od spletnega nakupa v 14 dneh."],
  ["Shipping and returns", "Free pickup in the shop, €4.50 delivery in Slovenia, postage abroad by weight, 14 days to return an online purchase."]);

export const dynamic = "force-dynamic";

// Model withdrawal form (EU Consumer Rights Directive, Annex I(B); the same content as Slovenia's form Obr. OP).
const FORM = {
  sl: { h: "Obrazec za odstop od pogodbe", lead: "Izpolnite in pošljite ta obrazec samo, če želite odstopiti od pogodbe. Lahko ga kopirate v e-pošto.",
    body: "Za: Striparna Stripolis, Poljanska cesta 11, 1000 Ljubljana, info@striparnastripolis.com\n\nS tem sporočam(-o), da odstopam(-o) od pogodbe za nakup naslednjega blaga:\n…\n\nNaročeno dne / prejeto dne: …\nŠtevilka naročila: …\nIme in priimek: …\nNaslov: …\nPodpis (samo če obrazec pošljete na papirju): …\nDatum: …" },
  en: { h: "Withdrawal form", lead: "Only fill in and send this form if you want to withdraw from the contract. You can copy it into an email.",
    body: "To: Striparna Stripolis, Poljanska cesta 11, 1000 Ljubljana, Slovenia, info@striparnastripolis.com\n\nI/We hereby give notice that I/we withdraw from my/our contract of sale of the following goods:\n…\n\nOrdered on / received on: …\nOrder number: …\nName: …\nAddress: …\nSignature (only if this form is sent on paper): …\nDate: …" },
};

const TEXT = {
  sl: {
    title: "Dostava in vračila",
    blocks: [
      ["Prevzem v trgovini", "Brezplačno. Ko je naročilo pripravljeno, vam pišemo, nato ga prevzamete v Striparni Stripolis, Poljanska cesta 11, Ljubljana."],
      ["Pošiljanje po Sloveniji", "S Pošto Slovenije za 4,50 € na naročilo do 2 kg (to je skoraj vsako naročilo), 5,50 € do 5 kg, 11 € do 10 kg, 14,50 € do 20 kg in 19 € do 31,5 kg. Paket običajno oddamo v 1–3 delovnih dneh, dostava traja še 1–2 delovna dneva."],
      ["Pošiljanje v tujino", "S sledljivo pošiljko Pošte Slovenije. Poštnina je odvisna od države in teže paketa, v košarici jo vidite, preden plačate. Na primer za en strip (do 1 kg): v EU 10 €, drugod po Evropi 12,50 €, drugam po svetu 17 €. Za države zunaj EU lahko prejemnik plača carino ali DDV. Če vaše države ni na seznamu, nam pišite na info@striparnastripolis.com."],
      ["Odstop od nakupa (vračilo v 14 dneh)", "Pri spletnem nakupu lahko brez navedbe razloga odstopite od pogodbe v 14 dneh od dne, ko strip prejmete (ali ga prevzamete v trgovini). Odstop nam sporočite z jasno izjavo, najlažje po e-pošti na info@striparnastripolis.com, lahko pa uporabite tudi spodnji obrazec. Rok je izpolnjen, če nam sporočilo pošljete pred iztekom 14 dni."],
      ["Kako vrnete strip", "Strip nam pošljite ali ga prinesete na Poljansko cesto 11, 1000 Ljubljana, najpozneje v 14 dneh od dne, ko ste nam sporočili odstop. Neposredne stroške vračila krijete vi. Odgovorni ste le za zmanjšanje vrednosti, ki je posledica ravnanja, ki ni potrebno za ogled stripa (npr. poškodbe)."],
      ["Vračilo denarja", "Vse plačano, vključno s stroški običajne dostave, vam vrnemo najpozneje v 14 dneh od dne, ko smo prejeli vaše sporočilo o odstopu, in sicer na enak način, kot ste plačali. Vračilo lahko zadržimo, dokler strip ne prispe k nam ali nam ne pošljete dokazila, da ste ga odposlali."],
      ["Poškodovan ali napačen strip", "Če strip prispe poškodovan ali vam pošljemo napačnega, nam pišite takoj, ko to opazite, po možnosti s fotografijo. Strip zamenjamo ali vrnemo denar, poštnino krijemo mi. Pri tem veljajo vse vaše pravice iz Zakona o varstvu potrošnikov (ZVPot-1)."],
      ["Nakupi v trgovini", "Za stripe, kupljene v trgovini, zakonska pravica do odstopa v 14 dneh ne velja. Pravice zaradi napak (stvarne napake) veljajo enako kot pri spletnem nakupu."],
    ],
  },
  en: {
    title: "Shipping and returns",
    blocks: [
      ["Pickup in the shop", "Free. We email you when your order is ready, then you pick it up at Striparna Stripolis, Poljanska cesta 11, Ljubljana."],
      ["Delivery in Slovenia", "By Post Slovenia, €4.50 per order up to 2 kg (almost every order), €5.50 up to 5 kg, €11 up to 10 kg, €14.50 up to 20 kg and €19 up to 31.5 kg. We usually post it within 1–3 working days; delivery takes another 1–2 working days."],
      ["Delivery abroad", "By tracked Post Slovenia mail. Postage depends on the country and the weight of the parcel, and you see it in the cart before you pay. For example, for one comic (up to 1 kg): €10 in the EU, €12.50 elsewhere in Europe, €17 to the rest of the world. Outside the EU the recipient may have to pay customs or VAT. If your country isn't listed, email us at info@striparnastripolis.com."],
      ["Changing your mind (14-day returns)", "If you bought online, you can withdraw from the purchase within 14 days of the day you receive the comic (or pick it up in the shop), without giving a reason. Tell us with a clear statement, most easily by email to info@striparnastripolis.com, or use the form below. You're in time if you send it before the 14 days are up."],
      ["How to send it back", "Post the comic to us or bring it to Poljanska cesta 11, 1000 Ljubljana, Slovenia, within 14 days of telling us. You pay the direct cost of returning it. You're only responsible for any loss in value caused by handling it more than needed to look at it (for example damage)."],
      ["Your refund", "We refund everything you paid, including the standard delivery cost, within 14 days of receiving your notice, using the same payment method you used. We may wait until the comic reaches us or you send proof that you've posted it."],
      ["Damaged or wrong comic", "If a comic arrives damaged or we sent the wrong one, email us as soon as you notice, ideally with a photo. We replace it or refund you, and we pay the postage. All your rights under Slovenian consumer law (ZVPot-1) apply."],
      ["Buying in the shop", "The 14-day right to withdraw doesn't apply to comics bought in the shop. Your rights if a comic is faulty are the same as for online purchases."],
    ],
  },
};

export default async function Shipping({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = lang === "en" ? TEXT.en : TEXT.sl;
  const form = lang === "en" ? FORM.en : FORM.sl;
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
