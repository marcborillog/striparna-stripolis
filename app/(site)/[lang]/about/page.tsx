import { getProducts } from "@/lib/data";
import { isSigned } from "@/lib/signed";
import { staticMeta } from "@/lib/seo";
import Link from "next/link";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";
import { Cover } from "@/components/Cover";
import "./about.css";

export const generateMetadata = staticMeta("/about", ["O nas", "Stripolis je neodvisna striparna, ustvarjalni studio in kulturna pobuda, ki jo vodi Zavod Stripolis, soorganizator festivala Tinta."], ["About us", "Stripolis is an independent comic book shop, creative studio and cultural initiative run by the Stripolis Institute, co-organiser of the Tinta comics festival."]);

export const dynamic = "force-dynamic";

/*
 * About page (Marc, 12 Dec). Intro text: Marc's. History and Izar: only facts from
 * RTV SLO (19 Dec 2019), STA/Metropolitan (20 Dec 2019), Visit Ljubljana (Oct 2025) and Wikipedia.
 * Slovene: my translation, for Izar to check. Marc writes his own bio: until then his card is not shown.
 */
const C = {
  en: {
    kicker: "About us",
    title: ["A space run", "by artists"],
    index: [["story", "Our story"], ["publishing", "Stripolis publishing"], ["team", "Meet the team"]],
    intro: [
      "Stripolis is an independent comic book shop, creative studio and cultural initiative run by the Stripolis Institute.",
      "We're here because we believe comics are more than entertainment. They're an art form, a way of seeing the world and a meeting point for different ideas, voices and perspectives.",
      "At our shop on Poljanska 11, you'll find Slovenian and international comics, graphic novels, independent publications, fanzines and illustrated books. From cult classics to unexpected discoveries, everything is selected by people who genuinely love reading comics.",
      "But Stripolis has always been about more than what's on the shelves. We co-organise the Tinta Comics Festival, host exhibitions, book launches, workshops and encounters with artists, and work to bring the local and international comics community closer together.",
    ],
    tagline: ["A place for comics.", "A space for people."],
    storyKicker: "History",
    storyTitle: "How Stripolis happened",
    story: [
      ["2012", "Comic nights", "It starts with monthly comic evenings at Kino Šiška: readings, talks and artists, organised by Izar Lunaček."],
      ["2013", "Stripolisfest", "The evenings grow into a festival. Stripolisfest runs in Ljubljana every year until 2016."],
      ["2014", "The first shop", "Our first comic shelves open at Pritličje, the bar next to Ljubljana's City Hall. Later the shop moves to Vodnikova domačija in Šiška."],
      ["2017", "Tinta", "Stripolisfest becomes Tinta, a bigger festival co-organised with Kino Šiška. Every year at Tinta we give the Zlatirepec award for the best Slovenian comics."],
      ["2019", "Poljanska 11", "In December the shop comes back to the centre, to Poljanska cesta 11: a comic shop, open studio and event space in one."],
      ["Today", "Still drawing", "Besides being the only shop in central Ljubljana specialising in graphic novels, we are proud to have become a cultural space and a meeting point for Ljubljana's artistic community."],
    ],
    pubKicker: "Publishing house",
    pubTitle: "We make comics too",
    pubText: "Stripolis is also a publisher. We publish Slovenian authors and bring great international comics into Slovenian, books we would want to find on our own shelves. Here are the ones on our shelves right now.",
    pubCta: "Explore the shop",
    teamKicker: "Meet the team",
    teamTitle: "The people behind the counter",
    izarRole: "Founder, cartoonist",
    izar: [
      "Izar draws comics, illustrates books and runs Stripolis. He studied painting at the Academy of Fine Arts and comparative literature in Ljubljana, and has a PhD in philosophy, which he later turned into a comic, Sveto in smešno.",
      "His comics have appeared since 1999 in Stripburger, Mladina, Delo and Slovenske novice. Paradise Misplaced was the first Slovenian web comic, and Animal Noir, drawn with Nejc Jurn, was the first Slovenian comic published in the USA (IDW, 2017). Three books he illustrated carry the Zlata hruška mark for quality children's books.",
      "He started the comic nights that grew into Stripolisfest and Tinta, and he is also behind Poljanska fest.",
    ],
    izarBooks: "His books in the shop",
    // Marc's own text (12 Dec)
    marcRole: "Event coordinator, writer",
    marc: [
      "Born in Barcelona and raised on comics, Marc trained as a journalist in Newcastle and landed in Ljubljana to volunteer for a Youth Center. One lucky day at the end of 2026 he went to Striparna Stripolis to buy a comic and, a few conversations later, he ended up deciding to help Izar relaunch the shop.",
      "Since then he has built this website and the system that keeps the shop running behind the scenes. He has also taken the initiative to open our second room to the public, so that it becomes a home for weekly events, concerts, workshops and anyone who wants to make things together.",
      "When he isn't at the shop (Saturdays and weekday afternoons), he writes, reads or makes music. His Slovenian is still a work in progress, so be patient, or teach him a couple of new words.",
    ],
  },
  sl: {
    kicker: "O nas",
    title: ["Prostor, ki ga", "vodijo umetniki"],
    index: [["story", "Naša zgodba"], ["publishing", "Založba Stripolis"], ["team", "Spoznajte ekipo"]],
    intro: [
      "Stripolis je neodvisna striparna, ustvarjalni studio in kulturna pobuda, ki jo vodi Zavod Stripolis.",
      "Tu smo, ker verjamemo, da so stripi več kot zabava. So umetnost, način gledanja na svet in stičišče različnih idej, glasov in pogledov.",
      "V naši striparni na Poljanski 11 boste našli slovenske in tuje stripe, grafične romane, neodvisne publikacije, fanzine in ilustrirane knjige. Od kultnih klasik do nepričakovanih odkritij: vse izberejo ljudje, ki stripe res radi berejo.",
      "A Stripolis je bil vedno več kot to, kar je na policah. Soorganiziramo festival stripa Tinta, pripravljamo razstave, predstavitve knjig, delavnice in srečanja z avtorji ter povezujemo domačo in mednarodno stripovsko skupnost.",
    ],
    tagline: ["Prostor za stripe.", "Prostor za ljudi."],
    storyKicker: "Zgodovina",
    storyTitle: "Kako je nastal Stripolis",
    story: [
      ["2012", "Stripovski večeri", "Začne se z mesečnimi stripovskimi večeri v Kinu Šiška: branja, pogovori in avtorji, ki jih pripravlja Izar Lunaček."],
      ["2013", "Stripolisfest", "Iz večerov zraste festival. Stripolisfest poteka v Ljubljani vsako leto do leta 2016."],
      ["2014", "Prva striparna", "Prve police s stripi odpremo v lokalu Pritličje poleg Mestne hiše. Pozneje se striparna preseli na Vodnikovo domačijo v Šiški."],
      ["2017", "Tinta", "Stripolisfest postane Tinta, večji festival, ki ga soorganiziramo s Kinom Šiška. Na Tinti vsako leto podelimo nagrado zlatirepec za najboljše slovenske stripe."],
      ["2019", "Poljanska 11", "Decembra se striparna vrne v središče, na Poljansko cesto 11: striparna, odprti atelje in prireditveni prostor hkrati."],
      ["Danes", "Še vedno rišemo", "Poleg tega, da smo edina trgovina v središču Ljubljane, specializirana za grafične romane, smo ponosni, da smo postali kulturni prostor in stičišče ljubljanske umetniške skupnosti."],
    ],
    pubKicker: "Založba",
    pubTitle: "Stripe tudi izdajamo",
    pubText: "Stripolis je tudi založba. Izdajamo slovenske avtorje in v slovenščino prinašamo odlične tuje stripe, knjige, ki bi jih želeli najti na svojih policah. Tukaj so tiste, ki so trenutno na naših policah.",
    pubCta: "Razišči trgovino",
    teamKicker: "Spoznajte ekipo",
    teamTitle: "Ljudje za pultom",
    izarRole: "Ustanovitelj, stripar",
    izar: [
      "Izar riše stripe, ilustrira knjige in vodi Stripolis. Študiral je slikarstvo na Akademiji za likovno umetnost in primerjalno književnost v Ljubljani ter doktoriral iz filozofije, doktorat pa pozneje predelal v strip Sveto in smešno.",
      "Njegovi stripi od leta 1999 izhajajo v Stripburgerju, Mladini, Delu in Slovenskih novicah. Založeni raj je bil prvi slovenski spletni strip, Animal Noir (Kosmati krimič), ki ga je narisal z Nejcem Jurnom, pa prvi slovenski strip, izdan v ZDA (IDW, 2017). Tri knjige z njegovimi ilustracijami nosijo znak kakovosti zlata hruška.",
      "Začel je stripovske večere, iz katerih sta zrasla Stripolisfest in Tinta, je pa tudi pobudnik festivala Poljanska fest.",
    ],
    izarBooks: "Njegove knjige v striparni",
    marcRole: "Koordinator dogodkov, pisatelj",
    marc: [
      "Marc se je rodil v Barceloni in odraščal ob stripih. Novinarstvo je študiral v Newcastlu, v Ljubljano pa je prišel kot prostovoljec v mladinskem centru. Nekega srečnega dne konec leta 2026 je prišel v Striparno Stripolis kupit strip in po nekaj pogovorih se je odločil, da bo Izarju pomagal striparno zagnati na novo.",
      "Od takrat je naredil to spletno stran in sistem, ki v ozadju skrbi za delovanje striparne. Dal je tudi pobudo, da naš drugi prostor odpremo javnosti, da postane dom tedenskih dogodkov, koncertov, delavnic in vseh, ki želijo skupaj kaj ustvariti.",
      "Ko ni v striparni (tam je ob sobotah in med tednom popoldne), piše, bere ali ustvarja glasbo. Njegova slovenščina je še v nastajanju, zato bodite potrpežljivi ali pa ga naučite kakšno novo besedo.",
    ],
  },
};

type Book = { slug: string; title: string; author: string; image_url: string };

export default async function About({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const x = C[lang === "en" ? "en" : "sl"];
  // From the cached product list, not new database reads (Neon transfer, Marc 13 Dec). Same rules as before.
  const shelf = (await getProducts()).filter(p => p.online && p.stock > 0 && (p.image_url || "").trim() !== "").sort((a, b) => a.id - b.id);
  const published: Book[] = shelf.filter(p => /stripolis/i.test(p.publisher || ""));
  const izarBooks: Book[] = shelf.filter(p => /lunaček/i.test(p.author || "")).slice(0, 4);
  return (
    <>
      <Header lang={lang} path="/about" state={state} announcement={announcement} active="about" />
      <main className="ab">
        {/* 1 · Intro */}
        <section className="ab-intro">
          <div className="wrap">
            <p className="ab-kicker">{x.kicker}</p>
            <h1 className={`ab-title ${lang === "en" ? "en" : "sl"}`}>{x.title.map(l => <span key={l}>{l}</span>)}</h1>
            <nav className="ab-index" aria-label={x.kicker}>
              {x.index.map(([id, label], i) => <a key={id} href={`#${id}`}><b>0{i + 1}</b>{label} ↓</a>)}
            </nav>
            <div className="ab-intro-grid">
              <div className="ab-intro-text">
                <p className="ab-lead">{x.intro[0]}</p>
                {x.intro.slice(1).map(p => <p key={p}>{p}</p>)}
              </div>
              <figure className="ab-photo">
                <img src="/img/shelf-classics.jpg" alt={lang === "en" ? "Comic shelves at Stripolis, Poljanska 11" : "Police s stripi v Stripolisu na Poljanski 11"} />
              </figure>
            </div>
          </div>
        </section>
        <div className="ab-tape" aria-label={x.tagline.join(" ")}><span>{x.tagline[0]}</span> <span>{x.tagline[1]}</span></div>

        {/* 2 · History: a strip of panels on dark */}
        <section id="story" className="ab-story">
          <div className="wrap">
            <p className="ab-kicker">{x.storyKicker}</p>
            <h2>{x.storyTitle}</h2>
            <ol className="ab-panels">
              {x.story.map(([year, title, text]) => (
                <li key={year}>
                  <span className="ab-year">{year}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 3 · Publishing: pink, covers on a table */}
        <section id="publishing" className="ab-pub">
          <div className="wrap">
            <div className="ab-pub-copy">
              <p className="ab-kicker">{x.pubKicker}</p>
              <h2>{x.pubTitle}</h2>
              <p>{x.pubText}</p>
              <Link className="ab-btn" href={`/${lang}/shop`}>{x.pubCta} →</Link>
            </div>
            {published.length > 0 && (
              <div className="ab-covers">
                {published.slice(0, 8).map((b, i) => (
                  <Link key={b.slug} href={`/${lang}/shop/${b.slug}`} style={{ ["--r" as string]: `${[-4, 3, -2, 5, -3, 2, -5, 4][i % 8]}deg` }} aria-label={b.title}>
                    <Cover src={b.image_url} title={b.title} author={b.author} signedLabel={isSigned(b) ? (lang === "sl" ? "Podpisano" : "Signed") : undefined} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4 · Team: comic-panel cards */}
        <section id="team" className="ab-team">
          <div className="wrap">
            <p className="ab-kicker">{x.teamKicker}</p>
            <h2>{x.teamTitle}</h2>
            <div className="ab-people">
            <article className="ab-person">
              <header>
                <img className="ab-face" src="/img/izar.webp" alt="Izar Lunaček" width={660} height={440} />
                <div>
                  <h3>Izar Lunaček</h3>
                  <p className="ab-role">{x.izarRole}</p>
                </div>
              </header>
              {x.izar.map(p => <p key={p}>{p}</p>)}
              {izarBooks.length > 0 && (
                <div className="ab-person-books">
                  <p className="ab-role">{x.izarBooks}</p>
                  <div>
                    {izarBooks.map(b => (
                      <Link key={b.slug} href={`/${lang}/shop/${b.slug}`} aria-label={b.title}><Cover src={b.image_url} title={b.title} author={b.author} signedLabel={lang === "sl" ? "Podpisano" : "Signed"} /></Link>
                    ))}
                  </div>
                </div>
              )}
            </article>
            <article className="ab-person">
              <header>
                <img className="ab-face" src="/img/marc.webp" alt="Marc Borillo" width={660} height={660} />
                <div>
                  <h3>Marc Borillo</h3>
                  <p className="ab-role">{x.marcRole}</p>
                  <p className="ab-web"><a href="https://marcborillo.com" target="_blank" rel="noopener">marcborillo.com ↗</a></p>
                </div>
              </header>
              {x.marc.map(p => <p key={p}>{p}</p>)}
            </article>
            </div>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
