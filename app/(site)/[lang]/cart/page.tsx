import { NOINDEX } from "@/lib/seo";
import { ONLINE_PAYMENTS } from "@/lib/site";
import { dict } from "@/lib/i18n";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";
import { CartView } from "@/components/CartView";

export const metadata = NOINDEX;

export const dynamic = "force-dynamic";

export default async function CartPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = dict(lang);
  const stripe = ONLINE_PAYMENTS;
  const pick = (k: keyof typeof t) => t[k] as string;
  const labels = Object.fromEntries(["cartTitle", "cartEmpty", "subtotal", "shipping", "pickup", "post", "name", "email", "phone", "phoneReq", "street", "postcode", "city", "country", "countryDefault", "addressField", "note", "placeOrder", "payOnline", "payLaterNote", "postNote", "shopCta"].map(k => [k, pick(k as keyof typeof t)]));
  return (
    <>
      <Header lang={lang} path="/cart" state={state} announcement={announcement} />
      <main className="band"><div className="wrap"><CartView lang={lang} t={labels} stripe={stripe} /></div></main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
