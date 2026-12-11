import Link from "next/link";
import { headers } from "next/headers";
import { getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";
import { ProductCard } from "@/components/ProductCard";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "404", robots: { index: false, follow: true } };

/** Our own "page not found": in the visitor's language, with the menu, a search box and a few comics in stock. */
export default async function NotFound() {
  // The middleware passes the path, so we know which language the visitor was in.
  const path = (await headers()).get("x-pathname") || "";
  const lang = path.startsWith("/en") ? "en" : "sl";
  const en = lang === "en";
  const { state, hours, announcement } = await pageBase(Promise.resolve({ lang }));
  const picks = (await getProducts({ onlineOnly: true }).catch(() => [])).filter(p => p.stock > 0).slice(0, 4);
  return (
    <>
      <Header lang={lang} path="" state={state} announcement={announcement} />
      <main className="band">
        <div className="wrap" style={{ maxWidth: 820 }}>
          <p className="eyebrow">404</p>
          <h1>{en ? "This page isn't here" : "Te strani ni"}</h1>
          <p style={{ fontSize: 19, marginTop: 14 }}>{en
            ? "The link may be old, or the comic may have sold out. Search our shelf:"
            : "Povezava je morda stara ali pa je strip razprodan. Poiščite ga na naši polici:"}</p>
          <form className="searchbox" action={`/${lang}/shop`} style={{ margin: "18px 0 10px", maxWidth: 520 }}>
            <label className="sr" htmlFor="nf-q">{en ? "Search author or title" : "Išči avtorja ali naslov"}</label>
            <input className="input" id="nf-q" name="q" type="search" placeholder={en ? "Search author or title" : "Išči avtorja ali naslov"} />
            <button className="btn searchgo" type="submit">{en ? "Search" : "Išči"}</button>
          </form>
          <p style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
            <Link className="link-arrow" href={`/${lang}/shop`}>{en ? "All comics" : "Vsi stripi"} →</Link>
            <Link className="link-arrow" href={`/${lang}`}>{en ? "Home" : "Domov"} →</Link>
            <Link className="link-arrow" href={`/${lang}/visit`}>{en ? "Visit us" : "Obiščite nas"} →</Link>
          </p>
        </div>
        {picks.length > 0 && (
          <div className="wrap" style={{ marginTop: 40 }}>
            <div className="sec-head"><h2>{en ? "On our shelf" : "Na naši polici"}</h2></div>
            <div className="grid">{picks.map(p => <ProductCard key={p.id} p={p} lang={lang} />)}</div>
          </div>
        )}
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
