import { getDict } from "@/lib/texts";
import { staticMeta } from "@/lib/seo";
import Link from "next/link";
import { getArrivals, getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { matchesSearch } from "@/lib/format";
import { Header, Footer } from "@/components/Chrome";
import { ProductCard } from "@/components/ProductCard";
import { RequestForm } from "@/components/forms";
import { TOPICS, isManga } from "@/lib/topics";
import { ShopFilters } from "@/components/ShopFilters";

export const generateMetadata = staticMeta("/shop", ["Trgovina: stripi in grafični romani", "Vsi stripi na naši polici: slovenski in angleški stripi, grafični romani, manga in otroški stripi. Rezerviraj na spletu in prevzemi na Poljanski 11 v Ljubljani."], ["Shop: comics and graphic novels", "Every comic on our shelf: Slovenian and English comics, graphic novels, manga and comics for kids. Reserve online and pick up at Poljanska 11, Ljubljana."]);

export const dynamic = "force-dynamic";

const PRICES: Record<string, [number, number]> = { u15: [0, 1499], "15-25": [1500, 2499], "25-40": [2500, 3999], o40: [4000, 1e9] };
const NEW_DAYS = 60;

export default async function Shop({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ f?: string; q?: string; sort?: string; p?: string; stock?: string; new?: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const sp = await searchParams;
  const { f = "all", q = "", sort = "" } = sp;
  const price = sp.p && sp.p in PRICES ? sp.p : "";
  const inStock = sp.stock === "1", onlyNew = sp.new === "1";
  const sl = lang === "sl";
  const t = await getDict(lang);
  const [all, arrivals] = await Promise.all([getProducts({ onlineOnly: true }), getArrivals()]);
  // "New in": came in a box (or was added) in the last 60 days, or marked "new" by hand.
  const since = Date.now() - NEW_DAYS * 864e5;
  const isNew = (p: (typeof all)[number]) => p.badge === "new" || (arrivals.get(p.id) ?? 0) >= since;
  const anyNew = all.some(isNew);
  // Nothing found as typed? Try again allowing a typo or two (Marc, 15 Dec).
  const typos = !!q && !all.some(p => matchesSearch(q, p));
  const list = all.filter(p =>
    (f === "all" || (f === "kids" ? p.kind === "kids" : f === "merch" ? (p.house || p.kind === "merch") : f === "manga" ? isManga(p) : p.lang === f)) &&
    (!price || (p.price_cents >= PRICES[price][0] && p.price_cents <= PRICES[price][1])) &&
    (!inStock || p.stock > 0) &&
    (!onlyNew || isNew(p)) &&
    matchesSearch(q, p, typos));
  // Sort: our order (featured first) by default, or newest / price / title / author.
  const coll = sl ? "sl" : "en";
  // First writer's surname: "Will Eisner (DC)" → Eisner, "Richard Adams, James Sturm" → Adams.
  const surname = (a: string) => (a.replace(/\([^)]*\)/g, " ").split(/[,&/;]| in | and /)[0].trim().split(/\s+/).pop() || "");
  const by: Record<string, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
    new: (a, b) => (arrivals.get(b.id) ?? 0) - (arrivals.get(a.id) ?? 0) || b.id - a.id,
    cheap: (a, b) => a.price_cents - b.price_cents,
    dear: (a, b) => b.price_cents - a.price_cents,
    az: (a, b) => a.title.localeCompare(b.title, coll),
    author: (a, b) => (!a.author ? 1 : 0) - (!b.author ? 1 : 0) || surname(a.author).localeCompare(surname(b.author), coll) || a.title.localeCompare(b.title, coll),
  };
  // "Stripolis" chip (Marc, 14 Dec): every book published by Zavod Stripolis first, then the Stripolis things (surprise gift…).
  if (by[sort]) list.sort(by[sort]);
  // Recommended (default): our order, but everything we have a copy of comes first; sold-out titles go to the end (Marc).
  else list.sort((a, b) => (f === "merch" ? Number(a.kind === "merch") - Number(b.kind === "merch") : 0) || Number(b.stock > 0) - Number(a.stock > 0));
  const sorts: [string, string][] = sl
    ? [["", "Priporočeno"], ["new", "Najnovejše"], ["cheap", "Cena: od najnižje"], ["dear", "Cena: od najvišje"], ["az", "Naslov A–Ž"], ["author", "Avtor A–Ž"]]
    : [["", "Recommended"], ["new", "Newest first"], ["cheap", "Price: low to high"], ["dear", "Price: high to low"], ["az", "Title A–Z"], ["author", "Author A–Z"]];
  const prices: [string, string][] = [["", sl ? "Vse cene" : "Any price"], ["u15", sl ? "Do 15 €" : "Under €15"], ["15-25", "15–25 €"], ["25-40", "25–40 €"], ["o40", sl ? "Nad 40 €" : "Over €40"]];
  const chips: [string, string][] = [["all", t.filters.all], ["sl", t.filters.sl], ["en", t.filters.en], ["manga", "Manga"], ["kids", t.filters.kids], ["merch", t.filters.merch]];
  // A link to the shop with the current choices, changing only some of them.
  const keep = { f: f !== "all" ? f : "", q, sort, p: price, stock: inStock ? "1" : "", new: onlyNew ? "1" : "" };
  const href = (ch: Partial<typeof keep>) => {
    const u = new URLSearchParams(Object.entries({ ...keep, ...ch }).filter(([, v]) => v) as [string, string][]).toString();
    return `/${lang}/shop${u ? `?${u}` : ""}`;
  };
  const filtered = !!(price || inStock || onlyNew || f !== "all");
  return (
    <>
      <Header lang={lang} path="/shop" state={state} announcement={announcement} active="shop" />
      <main>
        <div className="shop-head">
          <div className="wrap">
            <h1>{t.nav.shop}</h1>
            <div className="filters">
              {chips.map(([k, label]) => (
                <Link key={k} className="chip" href={href({ f: k !== "all" ? k : "", q: "" })} aria-current={f === k ? "true" : undefined}>{label}</Link>
              ))}
              <form className="searchbox" action={`/${lang}/shop`}>
                {Object.entries(keep).filter(([k, v]) => v && k !== "q").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
                <label className="sr" htmlFor="q">{t.search}</label>
                <input className="input" id="q" name="q" type="search" defaultValue={q} placeholder={t.search} />
                <button className="btn searchgo" type="submit" aria-label={lang === "en" ? "Search" : "Išči"}>{lang === "en" ? "Search" : "Išči"}</button>
              </form>
            </div>
            <p className="small" style={{ marginTop: 12 }}>
              <Link href={`/${lang}/darila`}><b>{lang === "en" ? "🎁 Gift ideas" : "🎁 Ideje za darila"}</b></Link>{" · "}
              {Object.values(TOPICS).filter(tp => all.some(tp.match)).map((tp, i) => (
                <span key={tp.path}>{i > 0 && " · "}<Link href={`/${lang}/${tp.path}`}>{lang === "en" ? tp.en[0] : tp.sl[0]}</Link></span>
              ))}
            </p>
          </div>
        </div>
        <section className="band" style={{ paddingTop: 32 }}>
          <div className="wrap">
            <div className="shop-bar">
              <p className="muted small">{t.results(list.length)}{(filtered || q) && <> · <Link href={`/${lang}/shop`}>{sl ? "počisti filtre" : "clear filters"} ×</Link></>}</p>
              <ShopFilters price={price} sort={sort} stock={inStock} fresh={anyNew ? onlyNew : null} t={{
                price: sl ? "Cena" : "Price", prices, sort: sl ? "Razvrsti" : "Sort by", sorts,
                stock: sl ? "Samo na zalogi" : "In stock only", fresh: sl ? "Samo novo" : "New in only",
              }} />
            </div>
            {list.length ? (
              <div className="grid">{list.map(p => <ProductCard key={p.id} p={p} lang={lang} />)}</div>
            ) : !q && filtered ? (
              <p>{sl ? "S temi filtri ni ničesar." : "Nothing matches these filters."} <Link href={`/${lang}/shop`}>{sl ? "Počisti filtre" : "Clear filters"}</Link></p>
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
