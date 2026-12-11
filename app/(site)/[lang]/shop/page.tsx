import { staticMeta } from "@/lib/seo";
import Link from "next/link";
import { dict } from "@/lib/i18n";
import { getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { matchesSearch } from "@/lib/format";
import { Header, Footer } from "@/components/Chrome";
import { ProductCard } from "@/components/ProductCard";
import { RequestForm } from "@/components/forms";
import { TOPICS, isManga } from "@/lib/topics";
import { SortSelect } from "@/components/SortSelect";

export const generateMetadata = staticMeta("/shop", ["Trgovina: stripi, grafični romani in manga", "Vsi stripi na naši polici: slovenski in angleški stripi, grafični romani, manga in otroški stripi. Rezervirajte na spletu in prevzemite na Poljanski 11 v Ljubljani."], ["Shop: comics, graphic novels and manga", "Every comic on our shelf: Slovenian and English comics, graphic novels, manga and comics for kids. Reserve online and pick up at Poljanska 11, Ljubljana."]);

export const dynamic = "force-dynamic";

export default async function Shop({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ f?: string; q?: string; sort?: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const { f = "all", q = "", sort = "" } = await searchParams;
  const t = dict(lang);
  const all = await getProducts({ onlineOnly: true });
  const list = all.filter(p =>
    (f === "all" || (f === "kids" ? p.kind === "kids" : f === "merch" ? p.kind === "merch" : f === "manga" ? isManga(p) : p.lang === f)) &&
    matchesSearch(q, p));
  // Sort: our order (featured first) by default, or newest / price / A–Z.
  const newest = (p: (typeof list)[number]) => new Date((p as { created_at?: string | Date }).created_at || 0).getTime() * 1000 + p.id;
  const by: Record<string, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
    new: (a, b) => newest(b) - newest(a),
    cheap: (a, b) => a.price_cents - b.price_cents,
    dear: (a, b) => b.price_cents - a.price_cents,
    az: (a, b) => a.title.localeCompare(b.title, lang === "sl" ? "sl" : "en"),
  };
  if (by[sort]) list.sort(by[sort]);
  const sorts: [string, string][] = lang === "sl"
    ? [["", "Priporočeno"], ["new", "Najnovejše"], ["cheap", "Cena: od najnižje"], ["dear", "Cena: od najvišje"], ["az", "Naslov A–Ž"]]
    : [["", "Recommended"], ["new", "Newest first"], ["cheap", "Price: low to high"], ["dear", "Price: high to low"], ["az", "Title A–Z"]];
  const chips: [string, string][] = [["all", t.filters.all], ["sl", t.filters.sl], ["en", t.filters.en], ["manga", "Manga"], ["kids", t.filters.kids], ["merch", t.filters.merch]];
  return (
    <>
      <Header lang={lang} path="/shop" state={state} announcement={announcement} active="shop" />
      <main>
        <div className="shop-head">
          <div className="wrap">
            <h1>{t.nav.shop}</h1>
            <div className="filters">
              {chips.map(([k, label]) => (
                <Link key={k} className="chip" href={`/${lang}/shop${(() => { const u = new URLSearchParams({ ...(k !== "all" ? { f: k } : {}), ...(sort ? { sort } : {}) }).toString(); return u ? `?${u}` : ""; })()}`} aria-current={f === k ? "true" : undefined}>{label}</Link>
              ))}
              <form className="searchbox" action={`/${lang}/shop`}>
                {f !== "all" && <input type="hidden" name="f" value={f} />}
                {sort && <input type="hidden" name="sort" value={sort} />}
                <label className="sr" htmlFor="q">{t.search}</label>
                <input className="input" id="q" name="q" type="search" defaultValue={q} placeholder={t.search} />
                <button className="btn searchgo" type="submit" aria-label={lang === "en" ? "Search" : "Išči"}>{lang === "en" ? "Search" : "Išči"}</button>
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
            <div className="shop-bar">
              <p className="muted small">{t.results(list.length)}</p>
              <SortSelect value={sort} options={sorts} label={lang === "sl" ? "Razvrsti" : "Sort by"} />
            </div>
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
