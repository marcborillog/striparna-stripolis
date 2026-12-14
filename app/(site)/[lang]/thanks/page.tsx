import { getDict } from "@/lib/texts";
import { NOINDEX } from "@/lib/seo";
import Link from "next/link";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";
import { ClearCart } from "@/components/ClearCart";

export const metadata = NOINDEX;

export const dynamic = "force-dynamic";

export default async function Thanks({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ order?: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const { order } = await searchParams;
  const t = await getDict(lang);
  return (
    <>
      <Header lang={lang} path="" state={state} announcement={announcement} />
      <main className="band"><div className="wrap" style={{ maxWidth: 820 }}>
        <ClearCart />
        <h1>{t.thanksTitle}</h1>
        {order && <p style={{ fontSize: 20, margin: "18px 0 28px" }}>{t.thanksText(Number(order))}</p>}
        <Link className="btn" href={`/${lang}/shop`}>{t.shopCta} →</Link>
      </div></main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
