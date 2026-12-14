import { getDict } from "@/lib/texts";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProducts } from "@/lib/data";
import { pageBase } from "@/lib/page";
import { pageMeta } from "@/lib/seo";
import { TOPICS } from "@/lib/topics";
import { Header, Footer } from "@/components/Chrome";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; topic: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, topic } = await params;
  const tp = TOPICS[topic];
  if (!tp) return {};
  const [title, description] = lang === "en" ? tp.en : tp.sl;
  return pageMeta(lang, `/${tp.path}`, title, description);
}

export default async function TopicPage({ params }: P) {
  const { topic } = await params;
  const tp = TOPICS[topic];
  if (!tp) notFound();
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = await getDict(lang);
  const [h1, , intro] = lang === "en" ? tp.en : tp.sl;
  const list = (await getProducts({ onlineOnly: true })).filter(tp.match).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
  return (
    <>
      <Header lang={lang} path={`/${tp.path}`} state={state} announcement={announcement} active="shop" />
      <main>
        <div className="shop-head">
          <div className="wrap">
            <h1>{h1}</h1>
            <p style={{ maxWidth: 720, marginTop: 14, fontSize: 18 }}>{intro}</p>
          </div>
        </div>
        <section className="band" style={{ paddingTop: 32 }}>
          <div className="wrap">
            <p className="muted small">{t.results(list.length)}</p>
            <div className="grid">{list.map(p => <ProductCard key={p.id} p={p} lang={lang} />)}</div>
            <p style={{ marginTop: 32 }}><Link className="link-arrow" href={`/${lang}/shop`}>{lang === "en" ? "All comics" : "Vsi stripi"} →</Link></p>
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
