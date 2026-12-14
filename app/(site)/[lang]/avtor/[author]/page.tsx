import { getDict } from "@/lib/texts";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { pageMeta } from "@/lib/seo";
import { authorPages } from "@/lib/topics";
import { Header, Footer } from "@/components/Chrome";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; author: string }> };

async function find(slug: string) {
  return authorPages(await getProducts({ onlineOnly: true })).get(slug);
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, author } = await params;
  const a = await find(author);
  if (!a) return {};
  return lang === "en"
    ? pageMeta(lang, `/avtor/${author}`, `${a.name}: comics in Ljubljana`, `${a.name} comics at Striparna Stripolis, Poljanska 11, Ljubljana: ${a.items.slice(0, 3).map(p => p.title).join(", ")}. Reserve online, pick up in the shop.`)
    : pageMeta(lang, `/avtor/${author}`, `${a.name}: stripi v Ljubljani`, `Stripi avtorja ${a.name} v Striparni Stripolis, Poljanska 11, Ljubljana: ${a.items.slice(0, 3).map(p => p.title).join(", ")}. Rezervirajte na spletu, prevzemite v trgovini.`);
}

export default async function AuthorPage({ params }: P) {
  const { author } = await params;
  const a = await find(author);
  if (!a) notFound();
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = await getDict(lang);
  return (
    <>
      <Header lang={lang} path={`/avtor/${author}`} state={state} announcement={announcement} active="shop" />
      <main>
        <div className="shop-head">
          <div className="wrap">
            <h1>{a.name}</h1>
            <p style={{ maxWidth: 720, marginTop: 14, fontSize: 18 }}>{lang === "en"
              ? `Every ${a.name} comic we have at Striparna Stripolis. Reserve online and pick up at Poljanska 11, Ljubljana.`
              : `Vsi stripi avtorja ${a.name}, ki jih imamo v Striparni Stripolis. Rezervirajte na spletu in prevzemite na Poljanski 11 v Ljubljani.`}</p>
          </div>
        </div>
        <section className="band" style={{ paddingTop: 32 }}>
          <div className="wrap">
            <p className="muted small">{t.results(a.items.length)}</p>
            <div className="grid">{a.items.map(p => <ProductCard key={p.id} p={p} lang={lang} />)}</div>
            <p style={{ marginTop: 32 }}><Link className="link-arrow" href={`/${lang}/shop`}>{lang === "en" ? "All comics" : "Vsi stripi"} →</Link></p>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
