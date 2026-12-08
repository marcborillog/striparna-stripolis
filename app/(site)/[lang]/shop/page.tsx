import { staticMeta } from "@/lib/seo";
import Link from "next/link";
import { dict } from "@/lib/i18n";
import { getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";
import { ProductCard } from "@/components/ProductCard";
import { RequestForm } from "@/components/forms";
import { TOPICS } from "@/lib/topics";

export const generateMetadata = staticMeta("/shop", ["Trgovina: stripi, grafični romani in manga", "Vsi stripi na naši polici: slovenski in angleški stripi, grafični romani, manga in otroški stripi. Rezervirajte na spletu in prevzemite na Poljanski 11 v Ljubljani."], ["Shop: comics, graphic novels and manga", "Every comic on our shelf: Slovenian and English comics, graphic novels, manga and comics for kids. Reserve online and pick up at Poljanska 11, Ljubljana."]);

export const dynamic = "force-dynamic";

export default async function Shop({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ f?: string; q?: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const { f = "all", q = "" } = await searchParams;
  const t = dict(lang);
  const all = await getProducts({ onlineOnly: true });
  const needle = q.trim().toLowerCase();
  const list = all.filter(p =>
    (f === "all" || (f === "kids" ? p.kind === "kids" : f === "merch" ? p.kind === "merch" : p.lang === f)) &&
    (!needle || `${p.author} ${p.title}`.toLowerCase().includes(needle)));
  const chips: [string, string][] = [["all", t.filters.all], ["sl", t.filters.sl], ["en", t.filters.en], ["kids", t.filters.kids], ["merch", t.filters.merch]];
  return (
    <>
      <Header lang={lang} path="/shop" state={state} announcement={announcement} active="shop" />
      <main>
        <div className="shop-head">
          <div className="wrap">
            <h1>{t.nav.shop}</h1>
            <div className="filters">
              {chips.map(([k, label]) => (
                <Link key={k} className="chip" href={`/${lang}/shop${k === "all" ? "" : `?f=${k}`}`} aria-current={f === k ? "true" : undefined}>{label}</Link>
              ))}
              <form className="searchbox" action={`/${lang}/shop`}>
                {f !== "all" && <input type="hidden" name="f" value={f} />}
                <label className="sr" htmlFor="q">{t.search}</label>
                <input className="input" id="q" name="q" defaultValue={q} placeholder={t.search} />
              </form>
            </div>
            <p className="small" style={{ marginTop: 12 }}>
              {Object.values(TOPICS).filter(tp => all.some(tp.match)).map((tp, i) => (
                <span key={tp.path}>{i > 0 && " · "}<Link href={`/${lang}/${tp.path}`}>{lang === "en" ? tp.en[0] : tp.sl[0]}</Link></span>
              ))}
            </p>
          </div>
        </div>
        <section className="band" style={{ paddingTop: 32 }}>
          <div className="wrap">
            <p className="muted small">{t.results(list.length)}</p>
            {list.length ? (
              <div className="grid">{list.map(p => <ProductCard key={p.id} p={p} lang={lang} />)}</div>
            ) : (
              <div style={{ maxWidth: 640 }}>
                <p>{t.noResults}</p>
                <RequestForm t={{ what: t.requestWhat, contact: t.requestContact, send: t.requestSend, ok: t.requestOk }} />
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
