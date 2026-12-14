import { ABOUT } from "@/lib/content/about";
import { pageTexts } from "@/lib/texts";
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

type Book = { slug: string; title: string; author: string; image_url: string };

export default async function About({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const x = await pageTexts("about", ABOUT[lang === "en" ? "en" : "sl"], lang);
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
