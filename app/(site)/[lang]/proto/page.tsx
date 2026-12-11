import type { Metadata } from "next";
import { getProducts } from "@/lib/data";
import { isLang } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { isAdult } from "@/lib/adult";
import { LogoWord } from "@/components/LogoWord";
import { ProtoClient, type PBook } from "@/components/proto/ProtoClient";
import "./proto.css";

// Design prototype (Marc, 11 Dec night): not linked anywhere, never indexed.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Prototip", robots: { index: false, follow: false } };

// Izar Lunaček's own drawings, as published by Center ilustracije (for the prototype only: Izar's originals go in the real thing).
const CI = "https://centerilustracije.si/wp-content/uploads/";
const IZAR = {
  elephants: `${CI}2021/12/11_Sloni-745x1024.jpg`,
  ship: `${CI}2021/12/09_Otros%CC%8Cke-ladja-duhov-748x1024.jpg`,
  goats: `${CI}2021/12/08_Otros%CC%8Cke-kozlic%CC%8Cki-748x1024.jpg`,
  wide: `${CI}2021/12/04_Blog-4-1536x1011.jpg`,
  minis: `${CI}2021/12/07_Miniji-768x567.jpg`,
  noir: `${CI}2021/12/02_Animal-noir-naslovka-675x1024.jpg`,
};

export default async function Proto({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const sl = lang === "sl";
  const all = (await getProducts({ onlineOnly: true })).filter(p => p.stock > 0 && p.image_url && p.kind !== "merch");
  const sequel = (t: string) => /\b(book|part|volume)\s+(two|three|four|five|six)\b|\b(vol\.?|volume|book|part|knjiga|del)\s*([2-9]|\d{2})\b|\b[2-9]\s*[–-]\s*\d|\s[2-9]$|\s[2-9]:/i.test(t);
  const books: PBook[] = all.map(p => ({
    id: p.id, slug: p.slug, title: p.title, author: p.author, price: p.price_cents, img: p.image_url,
    lang: p.lang, kids: p.kind === "kids", adult: isAdult(p), first: !sequel(p.title), house: !!p.house,
    izar: /Lunaček/.test(p.author), pub: p.publisher || "",
    text: (sl ? p.description_sl : p.description_en).slice(0, 420),
  }));
  const pick = (re: RegExp) => books.find(b => re.test(b.title));
  const frost = pick(/^Mrazova vojna/);
  return (
    <div className="px" data-lang={lang}>
      <header className="px-top">
        <a href={`/${lang}`} className="px-logo" aria-label="Striparna Stripolis"><LogoWord /></a>
        <nav>
          <a href={`/${lang}/shop`}>{sl ? "Trgovina" : "Shop"}</a>
          <a href="#polica">{sl ? "Polica" : "Shelf"}</a>
          <a href="#darila">{sl ? "Darila" : "Gifts"}</a>
          <a href="#izar">Izar</a>
          <a href="#obisk">{sl ? "Obisk" : "Visit"}</a>
        </nav>
        <a className="px-lang" href={`/${sl ? "en" : "sl"}/proto`}>{sl ? "EN" : "SL"}</a>
      </header>

      <main>
        {/* 1. The first screen is a comic page: three panels drawn in one after another */}
        <section className="px-page" aria-label={sl ? "Naslovnica" : "Front page"}>
          <figure className="pn pn-a">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IZAR.elephants} alt={sl ? "Risba Izarja Lunačka: sloni" : "Drawing by Izar Lunaček: elephants"} referrerPolicy="no-referrer" />
            <figcaption className="xbub">{sl ? "Stripi, grafični romani in ljudje, ki jih berejo. Poljanska 11." : "Comics, graphic novels and the people who read them. Poljanska 11."}</figcaption>
          </figure>
          <div className="pn pn-b">
            <p className="xkick">{sl ? "Striparna v Ljubljani" : "A comic shop in Ljubljana"}</p>
            <h1>{sl ? <>Vsaka knjiga<br />je okno.</> : <>Every book<br />is a window.</>}</h1>
            <a className="pbtn" href="#polica">{sl ? "Poglej polico" : "Browse the shelf"} ↓</a>
          </div>
          {frost && (
            <a className="pn pn-c" href={`/${lang}/shop/${frost.slug}`} data-vt={frost.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={frost.img} alt={frost.title} />
              <span className="tag">{sl ? "Božič 2026" : "Christmas 2026"}</span>
              <b>{sl ? "Božiček proti Dedku Mrazu proti Miklavžu. Novi strip Izarja Lunačka." : "Santa vs Grandfather Frost vs Saint Nicholas. Izar Lunaček's new comic."}</b>
            </a>
          )}
        </section>

        <ProtoClient lang={lang} books={books} izar={IZAR} />
      </main>
    </div>
  );
}
