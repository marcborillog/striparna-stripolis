import { NOINDEX } from "@/lib/seo";
import { ONLINE_PAYMENTS } from "@/lib/site";
import { dict } from "@/lib/i18n";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";
import { CartView } from "@/components/CartView";
import { sql } from "@/lib/db";

export const metadata = NOINDEX;

export const dynamic = "force-dynamic";

export default async function CartPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = dict(lang);
  const stripe = ONLINE_PAYMENTS;
  const pick = (k: keyof typeof t) => t[k] as string;
  const labels = Object.fromEntries(["cartTitle", "cartEmpty", "subtotal", "shipping", "pickup", "post", "name", "email", "phone", "phoneReq", "street", "postcode", "city", "country", "countryDefault", "addressField", "note", "placeOrder", "payOnline", "payLaterNote", "postNote", "shopCta", "postage", "otherCountry", "tooHeavy"].map(k => [k, pick(k as keyof typeof t)]));
  const rows = process.env.DATABASE_URL ? await sql<{ id: number; weight_g: number }[]>`select id, weight_g from products where online and weight_g is not null`.catch(() => []) : [];
  const weights = Object.fromEntries(rows.map(r => [r.id, r.weight_g]));
  return (
    <>
      <Header lang={lang} path="/cart" state={state} announcement={announcement} />
      <main className="band"><div className="wrap"><CartView lang={lang} t={labels} stripe={stripe} weights={weights} /></div></main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
