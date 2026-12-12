import Link from "next/link";
import { getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { staticMeta } from "@/lib/seo";
import { Header, Footer } from "@/components/Chrome";
import { ProductCard } from "@/components/ProductCard";
import type { Product } from "@/lib/types";

// Gift guide for people searching "darilo strip", "comic gift Ljubljana". Every list is built from what is online and in stock.
export const generateMetadata = staticMeta("/darila",
  ["Darila za ljubitelje stripov", "Ideje za darila iz Striparne Stripolis v Ljubljani: stripi do 15 €, za otroke, v slovenščini, naša priporočila in darilo-presenečenje. Prevzem na Poljanski 11 brezplačno."],
  ["Comic gift ideas", "Gift ideas from Striparna Stripolis, Ljubljana: comics under €15, for kids, in Slovenian, our picks and a surprise gift. Free pickup at Poljanska 11."]);

export const dynamic = "force-dynamic";

const T = {
  sl: {
    h1: "Darila za ljubitelje stripov",
    intro: "Strip je darilo, ki ga preberejo večkrat. Tu so naše ideje, vse na zalogi. Naročite na spletu in prevzemite v Striparni Stripolis na Poljanski 11 brezplačno, ali pa vam ga pošljemo (po Sloveniji 4,50 €, oddamo v 1–3 delovnih dneh). Ne veste, kaj izbrati? Pridite v trgovino in vam svetujemo.",
    surprise: ["Darilo-presenečenje", "Ne veste, kaj bere? Napišite nam, za koga je, mi pa izberemo strip in ga zapečatimo v ovojnico."],
    cheap: ["Do 15 €", "Majhna darila, velika zgodba."],
    kids: ["Za otroke", "Stripi, ob katerih se otroci zaljubijo v branje."],
    sl: ["V slovenščini", "Domači avtorji in najboljši prevodi."],
    picks: ["Naša priporočila", "Stripi, ki jih na polici najraje priporočamo."],
    more: "Poglej vse",
  },
  en: {
    h1: "Comic gift ideas",
    intro: "A comic is a gift people read more than once. Here are our ideas, all in stock. Order online and pick up for free at Striparna Stripolis, Poljanska 11, or we post it to you (€4.50 within Slovenia, sent within 1–3 working days). Not sure what to pick? Come to the shop and we'll help.",
    surprise: ["Surprise gift", "Not sure what they read? Tell us who it's for, and we pick a comic and seal it in an envelope."],
    cheap: ["Under €15", "Small gifts, big stories."],
    kids: ["For kids", "Comics that make kids fall in love with reading."],
    sl: ["In Slovenian", "Slovenian authors and the best translations."],
    picks: ["Our picks", "The comics we most like to recommend."],
    more: "See all",
  },
};

export default async function Gifts({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = lang === "en" ? T.en : T.sl;
  const all = (await getProducts({ onlineOnly: true })).filter(p => p.stock > 0);
  const books = all.filter(p => p.kind !== "merch");
  const sections: [string, string, Product[], string][] = [
    [t.surprise[0], t.surprise[1], all.filter(p => p.kind === "merch"), `/${lang}/shop?f=merch`],
    [t.cheap[0], t.cheap[1], books.filter(p => p.price_cents < 1500).sort((a, b) => b.price_cents - a.price_cents), `/${lang}/shop?p=u15&stock=1`],
    [t.kids[0], t.kids[1], all.filter(p => p.kind === "kids"), `/${lang}/za-otroke`],
    [t.sl[0], t.sl[1], books.filter(p => p.lang === "sl" && p.kind !== "kids"), `/${lang}/slovenski-stripi`],
    [t.picks[0], t.picks[1], books.filter(p => p.featured), `/${lang}/shop`],
  ];
  return (
    <>
      <Header lang={lang} path="/darila" state={state} announcement={announcement} active="gifts" />
      <main>
        <div className="shop-head">
          <div className="wrap">
            <h1>{t.h1}</h1>
            <p style={{ maxWidth: 720, marginTop: 14, fontSize: 18 }}>{t.intro}</p>
          </div>
        </div>
        {sections.filter(([, , list]) => list.length).map(([h, lead, list, more]) => (
          <section key={h} className="band" style={{ paddingTop: 32 }}>
            <div className="wrap">
              <h2>{h}</h2>
              <p className="muted" style={{ marginBottom: 16 }}>{lead}</p>
              <div className="grid">{list.slice(0, 8).map(p => <ProductCard key={p.id} p={p} lang={lang} />)}</div>
              {list.length > 8 && <p style={{ marginTop: 20 }}><Link className="link-arrow" href={more}>{t.more} ({list.length}) →</Link></p>}
            </div>
          </section>
        ))}
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
