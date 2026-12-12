import Link from "next/link";
import { getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { staticMeta } from "@/lib/seo";
import { Header, Footer } from "@/components/Chrome";
import { ProductCard } from "@/components/ProductCard";
import { GiftTabs } from "@/components/GiftTabs";
import { Cover } from "@/components/Cover";
import type { Product } from "@/lib/types";
import "./gifts.css";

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
    who: "Za koga je darilo?",
    n: (k: number) => `${k} ${k === 1 ? "strip" : k === 2 ? "stripa" : k < 5 ? "stripi" : "stripov"}`,
    pick: "Izberi",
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
    who: "Who is the gift for?",
    n: (k: number) => `${k} ${k === 1 ? "comic" : "comics"}`,
    pick: "Choose it",
  },
};

export default async function Gifts({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = lang === "en" ? T.en : T.sl;
  const all = (await getProducts({ onlineOnly: true })).filter(p => p.stock > 0);
  const books = all.filter(p => p.kind !== "merch");
  const surprise = all.find(p => p.kind === "merch" && /surprise|presene/i.test(`${p.slug} ${p.title}`)) ?? all.find(p => p.kind === "merch");
  const lists: [string, string[], Product[], string][] = [
    ["kids", t.kids, all.filter(p => p.kind === "kids"), `/${lang}/za-otroke`],
    ["sl", t.sl, books.filter(p => p.lang === "sl" && p.kind !== "kids"), `/${lang}/slovenski-stripi`],
    ["cheap", t.cheap, books.filter(p => p.price_cents < 1500).sort((a, b) => b.price_cents - a.price_cents), `/${lang}/shop?p=u15&stock=1`],
    ["picks", t.picks, books.filter(p => p.featured), `/${lang}/shop`],
  ];
  const tabs = lists.filter(([, , list]) => list.length).map(([key, [title, lead], list, more]) => ({
    key, title, lead, count: t.n(list.length),
    panel: (
      <>
        <div className="grid gf-grid">{list.slice(0, 10).map(p => <ProductCard key={p.id} p={p} lang={lang} />)}</div>
        {list.length > 10 && <p className="gf-more"><Link className="link-arrow" href={more}>{t.more} ({list.length}) →</Link></p>}
      </>
    ),
  }));
  return (
    <>
      <Header lang={lang} path="/darila" state={state} announcement={announcement} active="gifts" />
      <main className="gf">
        <div className="shop-head gf-head">
          <div className="wrap">
            <div>
              <h1>{t.h1}</h1>
              <p className="gf-intro">{t.intro}</p>
            </div>
            {surprise && (
              <Link className="gf-surprise" href={`/${lang}/shop/${surprise.slug}`}>
                <span className="gf-surprise-img"><Cover src={surprise.image_url} title={surprise.title} author={surprise.author} /></span>
                <span>
                  <b>{t.surprise[0]}</b>
                  <span>{t.surprise[1]}</span>
                  <em>{(surprise.price_cents / 100).toFixed(surprise.price_cents % 100 ? 2 : 0).replace(".", lang === "sl" ? "," : ".")} € · {t.pick} →</em>
                </span>
              </Link>
            )}
          </div>
        </div>
        <section className="band gf-pick">
          <div className="wrap">
            <h2>{t.who}</h2>
            <GiftTabs tabs={tabs} label={t.who} />
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
