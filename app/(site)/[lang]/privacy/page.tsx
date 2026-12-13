import { staticMeta } from "@/lib/seo";
import { pageBase } from "@/lib/page";
import { Header, Footer } from "@/components/Chrome";

export const generateMetadata = staticMeta("/privacy",
  ["Varstvo osebnih podatkov", "Katere osebne podatke zbira Striparna Stripolis, zakaj, kako dolgo jih hranimo in kakšne so vaše pravice."],
  ["Privacy policy", "What personal data Striparna Stripolis collects, why, how long we keep it and what your rights are."]);

export const dynamic = "force-dynamic";

// Describes only what the website really does (orders, Stripe, Zoho mail, newsletter, comic requests; no ad cookies; visit counts with cookieless Cloudflare Web Analytics).
const TEXT = {
  sl: {
    title: "Varstvo osebnih podatkov",
    blocks: [
      ["Kdo smo", "Upravljavec osebnih podatkov je Zavod Stripolis (Striparna Stripolis), sedež Ziherlova ulica 6, 1000 Ljubljana, matična številka 6709842000, davčna številka 12354520. Trgovina je na Poljanski cesti 11, 1000 Ljubljana, e-pošta info@striparnastripolis.com. Za vsa vprašanja o vaših podatkih nam pišite na ta naslov."],
      ["Naročila", "Ko naročite na spletu, potrebujemo ime, e-pošto, po želji telefon, pri pošiljanju še naslov, ter kaj ste naročili. Te podatke uporabimo, da naročilo pripravimo, vam pišemo o njem in ga pošljemo (naslov dobi Pošta Slovenije). Hranimo jih toliko časa, kot to zahteva računovodska in davčna zakonodaja."],
      ["Plačila", "Plačila s kartico obdela Stripe. Številke vaše kartice nikoli ne vidimo in je ne hranimo."],
      ["Iskanje stripa", "Če nas prek obrazca prosite, da poiščemo strip, hranimo vaš kontakt in kaj iščete, dokler zadeve ne zaključimo."],
      ["E-novice", "Če se prijavite na e-novice, hranimo vaš e-naslov in jezik ter vam enkrat na mesec pišemo o novostih in dogodkih. Odjavite se lahko kadarkoli: pišite nam in vaš naslov izbrišemo."],
      ["Piškotki", "Ne uporabljamo piškotkov za oglaševanje ali analitiko in vas ne sledimo. Obiske štejemo s Cloudflare Web Analytics, ki ne uporablja piškotkov in ne zbira osebnih podatkov (le skupno število obiskov, ogledane strani, državo in vrsto naprave). Vsebino košarice si zapomni vaš brskalnik (lokalna shramba), dokler ne oddate naročila."],
      ["Kdo še obdeluje podatke", "Spletna stran teče pri Vercelu, podatki so v bazi pri Neonu, e-pošto pošiljamo prek Zoho Mail, plačila obdela Stripe, pošiljke dostavi Pošta Slovenije. Vsak dobi le to, kar potrebuje za svoje delo. Vaših podatkov ne prodajamo in jih ne dajemo drugim."],
      ["Vaše pravice", "Lahko zahtevate vpogled v svoje podatke, popravek, izbris ali omejitev obdelave in ugovarjate obdelavi. Pišite nam na info@striparnastripolis.com. Če menite, da z vašimi podatki ne ravnamo prav, se lahko pritožite pri Informacijskem pooblaščencu (www.ip-rs.si)."],
    ],
  },
  en: {
    title: "Privacy policy",
    blocks: [
      ["Who we are", "The data controller is Zavod Stripolis (Striparna Stripolis), registered office Ziherlova ulica 6, 1000 Ljubljana, Slovenia, registration no. 6709842000, tax no. 12354520. The shop is at Poljanska cesta 11, 1000 Ljubljana; email info@striparnastripolis.com. Email us there with any question about your data."],
      ["Orders", "When you order online we need your name, email, optionally a phone number, your address if we post it, and what you ordered. We use this to prepare your order, write to you about it and send it (Post Slovenia gets the address). We keep it for as long as accounting and tax law requires."],
      ["Payments", "Card payments are processed by Stripe. We never see or store your card number."],
      ["Comic requests", "If you ask us through the form to find a comic, we keep your contact and what you're looking for until we've dealt with it."],
      ["Newsletter", "If you sign up for the newsletter we keep your email and language and write to you once a month about new arrivals and events. You can unsubscribe at any time: email us and we delete your address."],
      ["Cookies", "We don't use advertising or analytics cookies and we don't track you. We count visits with Cloudflare Web Analytics, which uses no cookies and collects no personal data (only total visits, pages viewed, country and device type). Your browser remembers your cart (local storage) until you place the order."],
      ["Who else handles data", "The website runs on Vercel, the data is stored with Neon, we send email through Zoho Mail, Stripe processes payments and Post Slovenia delivers parcels. Each gets only what it needs to do its job. We don't sell your data or give it to anyone else."],
      ["Your rights", "You can ask to see your data, correct it, delete it or limit how we use it, and you can object to its use. Email info@striparnastripolis.com. If you think we're mishandling your data, you can complain to the Slovenian Information Commissioner (www.ip-rs.si)."],
    ],
  },
};

export default async function Privacy({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, state, hours, announcement } = await pageBase(params);
  const t = lang === "en" ? TEXT.en : TEXT.sl;
  return (
    <>
      <Header lang={lang} path="/privacy" state={state} announcement={announcement} />
      <main>
        <section className="band">
          <div className="wrap" style={{ maxWidth: 760 }}>
            <h1>{t.title}</h1>
            {t.blocks.map(([h, p]) => (
              <div key={h} style={{ marginTop: 28 }}>
                <h3 style={{ marginBottom: 6 }}>{h}</h3>
                <p style={{ fontSize: 18 }}>{p}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer lang={lang} hours={hours} />
    </>
  );
}
