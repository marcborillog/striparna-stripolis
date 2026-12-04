import Link from "next/link";
import type { Metadata } from "next";
import { dict } from "@/lib/i18n";
import { getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";
import { Cover } from "@/components/Cover";
import { ProductCard, teaser } from "@/components/ProductCard";
import { Shelf } from "@/components/Shelf";
import { RequestForm } from "@/components/forms";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = dict(lang === "en" ? "en" : "sl");
  return { title: `Striparna Stripolis · ${t.heroKicker}`, description: t.heroText, alternates: { languages: { sl: "/sl", en: "/en" } } };
}

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, today, announcement } = await pageBase(params);
  const t = dict(lang);
  const products = await getProducts({ onlineOnly: true });
  const desc = (p: (typeof products)[number]) => (lang === "en" ? p.description_en : p.description_sl);
  const featured = products.filter(p => p.featured);
  const fan = featured.slice(0, 4);
  const fresh = products.filter(p => p.badge === "new");
  const picks = products.filter(p => desc(p).length > 120 && !fresh.includes(p)).slice(0, 10);
  const made = products.filter(p => /Graščina/.test(p.title) && p.badge !== "set").slice(0, 3);
  const kids = products.filter(p => p.kind === "kids");

  return (
    <>
      <Header lang={lang} path="" state={state} announcement={announcement} />
      <main>
        <section className="hero">
          <div className="wrap">
            <div>
              <p className="eyebrow">{t.heroKicker}</p>
              <h1>{t.heroTitle}</h1>
              <p>{t.heroText}</p>
              <div className="ctas">
                <Link className="btn" href={`/${lang}/shop`}>{t.shopCta}</Link>
                <Link className="btn ghost" href={`/${lang}/visit`}>{t.visitCta}</Link>
              </div>
            </div>
            <div className="trio">
              {fan.slice(0, 3).map((p, i) => (
                <Link key={p.id} href={`/${lang}/shop/${p.slug}`} aria-label={p.title}>
                  <Cover src={p.image_url} title={p.title} author={p.author} eager={i < 3} />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {fresh.length > 0 && (
          <section className="band rule">
            <div className="wrap">
              <div className="sec-head">
                <h2>{t.newTitle}</h2>
                <Link className="link-arrow" href={`/${lang}/shop`}>{t.allBooks}</Link>
              </div>
              <div className="grid">{fresh.map(p => <ProductCard key={p.id} p={p} lang={lang} />)}</div>
            </div>
          </section>
        )}

        <section className="band rule">
          <div className="wrap">
            <Shelf prev="←" next="→" head={<div><h2>{t.picksTitle}</h2><p>{t.picksText}</p></div>}>
              {picks.map(p => (
                <Link key={p.id} href={`/${lang}/shop/${p.slug}`} className="pick">
                  <Cover src={p.image_url} title={p.title} author={p.author} />
                  <div>
                    <div className="quote">{teaser(desc(p), 170)}</div>
                    <div className="who">{p.author} · {p.title}</div>
                  </div>
                </Link>
              ))}
            </Shelf>
          </div>
        </section>

        <section className="split made band rule">
          <div className="wrap">
            <div>
              <h2>{t.homemadeTitle}</h2>
              <p className="big" style={{ marginTop: 14 }}>{t.homemadeText}</p>
              <Link className="link-arrow" href={`/${lang}/shop?f=sl`}>{t.filters.sl}</Link>
            </div>
            <div className="covers">
              {made.map(p => (
                <Link key={p.id} href={`/${lang}/shop/${p.slug}`}><Cover src={p.image_url} title={p.title} author={p.author} badge={p.badge} badgeLabel={t.badges[p.badge]} /></Link>
              ))}
            </div>
          </div>
        </section>

        <section className="band rule">
          <div className="wrap">
            <div className="sec-head">
              <h2>{t.kidsTitle}</h2>
              <Link className="link-arrow" href={`/${lang}/shop?f=kids`}>{t.filters.kids}</Link>
            </div>
            <div className="grid">{kids.map(p => <ProductCard key={p.id} p={p} lang={lang} />)}</div>
          </div>
        </section>

        <section className="split band rule" id="obisk">
          <div className="wrap">
            <div>
              <h2>{t.visitTitle}</h2>
              <p className="big" style={{ marginTop: 14 }}>{t.visitText}</p>
              <p className="addr" style={{ marginTop: 24 }}>{t.address}</p>
              <p><a className="link-arrow" href="https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana">{t.directions}</a></p>
            </div>
            <div>
              <h3 style={{ marginBottom: 12 }}>{t.hoursTitle}</h3>
              <ul className="hours">
                {hours.map(h => (
                  <li key={h.dow} className={h.dow === today.dow ? "today" : ""}>
                    <span>{t.days[h.dow]}{h.dow === 5 && h.is_open && <span className="new">{t.badges.new}</span>}</span>
                    <span className="t">{h.is_open ? `${h.opens}–${h.closes}` : t.closed}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="split band rule">
          <div className="wrap">
            <div>
              <h2>{t.requestTitle}</h2>
              <p className="big" style={{ marginTop: 14 }}>{t.requestText}</p>
            </div>
            <div style={{ alignSelf: "center" }}>
              <RequestForm t={{ what: t.requestWhat, contact: t.requestContact, send: t.requestSend, ok: t.requestOk }} />
            </div>
          </div>
        </section>

        <section className="split band rule">
          <div className="wrap">
            <h2>{t.eventsTitle}</h2>
            <div>
              <p className="big">{t.eventsText}</p>
              <a className="link-arrow" href="https://www.instagram.com/stripolisstacuna">Instagram</a>
            </div>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
