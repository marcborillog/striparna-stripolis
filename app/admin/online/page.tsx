import Link from "next/link";
import { sql } from "@/lib/db";
import { euro } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { OnlineItem } from "@/components/OnlineItem";

export const dynamic = "force-dynamic";

const T = {
  sl: {
    title: "Na spletu", lead: "Stripi na zalogi, kot jih vidijo kupci na spletu. Trije seznami: novi naslovi za odobritev, stripi, ki jim kaj manjka, in cene za potrditev.",
    lists: { new: "Novi", missing: "Manjka kaj", price: "Cena za potrditev", all: "Vsi" } as Record<string, string>,
    help: { new: "Novi naslovi (iz paketov ali dodani ročno). Preglej sliko in opis, nato »Odobri in objavi«.", missing: "Rdeče = zaradi tega ni na spletu (strani, cena). Oranžno = na spletu je, a brez slike/opisa. ✨ poišče samo v zanesljivih virih; kar ne najde, vpiši ročno.", price: "Cena je bila ocenjena. Potrdi jo ali popravi.", all: "Vsi stripi na zalogi ali na spletu." } as Record<string, string>,
    none: "Tu ni ničesar. 🎉",
    card: {
      on: "Na spletu ✓", onBlocked: "vklopljeno, a skrito (glej rdeče)", off: "Skrito na spletu", show: "Pokaži na spletu", hide: "Skrij s spleta", photo: "📷 Fotografija", cover: "Poišči naslovnico",
      noneOnline: "Naslovnice ni na spletu → 📷 fotografiraj.", again: "Poskusi znova", ai: "✨ Opis z UI", approve: "✓ Odobri", approvePub: "✓ Odobri in objavi", confirm: "✓ Potrdi ceno", badPrice: "Te cene ne razumem (npr. 24,99)", okPrice: "✓ Cena potrjena", noPrice: "ni cene → ni na spletu", searched: "iskano", notAnywhere: "ni v zanesljivih virih → vpiši ročno",
      edit: "Uredi besedilo", author: "Avtor", sl: "Opis (slovensko)", en: "Opis (angleško)", img: "Povezava do slike", save: "Shrani", stock: "na zalogi",
      noImg: "ni slike", noDesc: "ni opisa", noAuthor: "ni avtorja", noPages: "ni števila strani → skrito na spletu (za poštnino)", pages: "Strani", noIsbn: "ni ISBN",
      fill: "✨ Dopolni, kar manjka", fillAgain: "✨ Išči znova", busyFill: "✨ Iščem po katalogih in spletu… (do 1 min)", filled: "Dopolnjeno:", notFound: "Ni najdeno:", nothing: "Ni bilo kaj dopolniti",
      f_cover: "naslovnica", f_desc: "opis", f_pages: "strani", f_isbn: "ISBN", f_author: "avtor",
      busyShow: "Objavljam na spletu…", busyHide: "Skrivam s spleta…", busyPhoto: "Nalagam fotografijo…", busyCover: "Iščem naslovnico…", busyAi: "✨ UI piše opis… (do 20 s)", busyApprove: "Odobravam…", busyAuto: "✨ UI išče naslovnico in piše opis… osveži čez minuto", busySave: "Shranjujem…",
      okPhoto: "✓ Fotografija naložena", okCover: "✓ Naslovnica najdena", noCover: "Naslovnice ni bilo mogoče najti", okAi: "✓ Opis napisan, preveri ga", noAi: "UI ni uspela", okSave: "✓ Shranjeno", okApprove: "✓ Odobreno", failed: "Ni uspelo, poskusi znova",
    },
  },
  en: {
    title: "Online stock", lead: "The comics in stock as customers see them online. Three lists: new titles to approve, comics missing something, and prices to confirm.",
    lists: { new: "New", missing: "Missing something", price: "Price to confirm", all: "All" } as Record<string, string>,
    help: { new: "New titles (from boxes or added by hand). Check the picture and text, then “Approve & publish”.", missing: "Red = this keeps it off the website (pages, price). Orange = it's online but bare (no picture/description). ✨ only searches reliable sources; whatever it can't find, type in by hand.", price: "This price was estimated. Confirm it or correct it.", all: "Every comic in stock or on the website." } as Record<string, string>,
    none: "Nothing here. 🎉",
    card: {
      on: "Online ✓", onBlocked: "switched on, but hidden (see red)", off: "Hidden from website", show: "Show on website", hide: "Hide from website", photo: "📷 Photo", cover: "Find cover",
      noneOnline: "No cover online → 📷 take a photo.", again: "Try again", ai: "✨ Description with AI", approve: "✓ Approve", approvePub: "✓ Approve & publish", confirm: "✓ Confirm price", badPrice: "I can't read that price (e.g. 24.99)", okPrice: "✓ Price confirmed", noPrice: "no price → not on the website", searched: "searched", notAnywhere: "not in any reliable source → type it in",
      edit: "Edit text", author: "Author", sl: "Description (Slovenian)", en: "Description (English)", img: "Image link", save: "Save", stock: "in stock",
      noImg: "no picture", noDesc: "no description", noAuthor: "no author", noPages: "no page count → hidden on the website (needed for postage)", pages: "Pages", noIsbn: "no ISBN",
      fill: "✨ Fill in what's missing", fillAgain: "✨ Search again", busyFill: "✨ Searching catalogues and the web… (up to 1 min)", filled: "Filled:", notFound: "Not found:", nothing: "Nothing to fill",
      f_cover: "cover", f_desc: "description", f_pages: "pages", f_isbn: "ISBN", f_author: "author",
      busyShow: "Publishing on the website…", busyHide: "Hiding from the website…", busyPhoto: "Uploading photo…", busyCover: "Searching for a cover…", busyAi: "✨ AI is writing… (up to 20 s)", busyApprove: "Approving…", busyAuto: "✨ AI is finding a cover and writing the description… refresh in a minute", busySave: "Saving…",
      okPhoto: "✓ Photo uploaded", okCover: "✓ Cover found", noCover: "No cover found", okAi: "✓ Description written, check it", noAi: "AI didn't work", okSave: "✓ Saved", okApprove: "✓ Approved", failed: "Didn't work, try again",
    },
  },
};

/** The three lists. "missing" = what keeps a comic off the website or makes it look bare there. */
const MISSING = sql`(coalesce(image_url, '') = '' or coalesce(description_sl, '') = '' or coalesce(description_en, '') = ''
  or (kind <> 'merch' and (coalesce(pages, 0) = 0 or coalesce(author, '') = '')) or price_cents = 0)`;
const LISTS = {
  new: sql`not reviewed`,
  missing: MISSING,
  price: sql`(price_tbc and price_cents > 0)`,
  all: sql`true`,
};
type List = keyof typeof LISTS;

export default async function Online({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const lang = await adminLang();
  const t = T[lang];
  const sp = await searchParams;
  const base = sql`kind <> 'merch' and (stock > 0 or online)`;
  const [counts] = await sql<Record<List, number>[]>`
    select count(*) filter (where ${LISTS.new})::int as new, count(*) filter (where ${LISTS.missing})::int as missing,
      count(*) filter (where ${LISTS.price})::int as price, count(*)::int as all
    from products where ${base}`;
  // Open on the first list that has something in it.
  const f: List = sp.f && sp.f in LISTS ? (sp.f as List) : counts.new ? "new" : counts.missing ? "missing" : counts.price ? "price" : "all";
  // Fixed order (title), so cards never change place while you work on them.
  const products = await sql<(Product & { reviewed: boolean; cover_search: string; lookup_at: string | null })[]>`
    select *, to_char(lookup_at at time zone 'Europe/Ljubljana', 'DD. MM.') as lookup_at from products where ${base} and ${LISTS[f]}
    order by title, id`;
  return (
    <AdminShell active="online">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      <nav className="tabs">
        {(Object.keys(LISTS) as List[]).map(k => <Link key={k} href={`/admin/online?f=${k}`} aria-current={f === k ? "page" : undefined}>{t.lists[k]} ({counts[k]})</Link>)}
      </nav>
      <p className="muted small">{t.help[f]}</p>
      {products.length === 0 && <p className="box muted">{t.none}</p>}
      <div className="online-list">
        {products.map(p => (
          <OnlineItem key={p.id} t={t.card} list={f} lang={lang} back={`/admin/online?f=${f}`} p={{
            id: p.id, title: p.title, author: p.author, price: euro(p.price_cents, lang), price_raw: (p.price_cents / 100).toFixed(2).replace(".", ","), stock: p.stock, online: p.online, reviewed: p.reviewed,
            price_tbc: !!p.price_tbc, price_zero: !p.price_cents, lookup_at: p.lookup_at,
            image_url: p.image_url, description_sl: p.description_sl, description_en: p.description_en, cover_search: p.cover_search, pages: p.pages || 0, isbn: p.isbn || "", merch: p.kind === "merch",
          }} />
        ))}
      </div>
    </AdminShell>
  );
}
