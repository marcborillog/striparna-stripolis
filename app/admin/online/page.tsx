import Link from "next/link";
import { sql } from "@/lib/db";
import { euro } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { OnlineItem } from "@/components/OnlineItem";

export const dynamic = "force-dynamic";

const T = {
  sl: {
    title: "Na spletu", lead: "Stripi na zalogi in kaj od tega vidijo kupci na spletu.",
    lists: { missing: "Manjka kaj", hidden: "Skrito", online: "Na spletu", all: "Vsi" } as Record<string, string>,
    subs: { info: "Manjkajo podatki", price: "Cena za potrditev" } as Record<string, string>,
    help: { info: "Rdeče = zaradi tega ne more biti na spletu (strani, cena). Oranžno = lahko je na spletu, a brez slike/opisa. ✨ išče samo v zanesljivih virih; kar ne najde, vpiši ročno.", price: "Cena je bila ocenjena. Lahko je na spletu, a jo potrdi ali popravi.", hidden: "Na zalogi, a ne na spletu. Strip brez števila strani ali brez cene ne more biti na spletu.", online: "To vidijo kupci v spletni trgovini.", all: "Vsi stripi na zalogi ali na spletu." } as Record<string, string>,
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
    title: "Online stock", lead: "The comics in stock, and which of them customers see online.",
    lists: { missing: "Missing something", hidden: "Hidden", online: "On the website", all: "All" } as Record<string, string>,
    subs: { info: "Missing information", price: "Price to confirm" } as Record<string, string>,
    help: { info: "Red = it can't be on the website because of this (pages, price). Orange = it can be online, but bare (no picture/description). ✨ only searches reliable sources; whatever it can't find, type in by hand.", price: "This price was estimated. It can be online, but confirm it or correct it.", hidden: "In stock but not on the website. A comic without a page count or a price can't be on the website.", online: "What customers see in the online shop.", all: "Every comic in stock or on the website." } as Record<string, string>,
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

/** Missing something = missing information (red: keeps it off the website; orange: bare) or a price to confirm (can be online). */
const INFO = sql`(coalesce(image_url, '') = '' or coalesce(description_sl, '') = '' or coalesce(description_en, '') = ''
  or (kind <> 'merch' and (coalesce(pages, 0) = 0 or coalesce(author, '') = '')) or price_cents = 0)`;
const PRICE = sql`(price_tbc and price_cents > 0)`;
const LISTS = {
  missing: sql`(${INFO} or ${PRICE})`,
  hidden: sql`not online`,
  online: sql`online`,
  all: sql`true`,
};
type List = keyof typeof LISTS;
const SUB = { info: INFO, price: PRICE };
type Sub = keyof typeof SUB;

export default async function Online({ searchParams }: { searchParams: Promise<{ f?: string; s?: string }> }) {
  const lang = await adminLang();
  const t = T[lang];
  const sp = await searchParams;
  const base = sql`kind <> 'merch' and (stock > 0 or online)`;
  const [counts] = await sql<(Record<List, number> & Record<Sub, number>)[]>`
    select count(*) filter (where ${LISTS.missing})::int as missing, count(*) filter (where ${LISTS.hidden})::int as hidden,
      count(*) filter (where ${LISTS.online})::int as online, count(*)::int as all,
      count(*) filter (where ${INFO})::int as info, count(*) filter (where ${PRICE})::int as price
    from products where ${base}`;
  const f: List = sp.f && sp.f in LISTS ? (sp.f as List) : counts.missing ? "missing" : "hidden";
  // Inside "Missing something": information first (it keeps comics off the website), then prices to confirm.
  const sub: Sub | "" = f !== "missing" ? "" : sp.s && sp.s in SUB ? (sp.s as Sub) : counts.info ? "info" : "price";
  // Fixed order (title), so cards never change place while you work on them.
  const products = await sql<(Product & { reviewed: boolean; cover_search: string; lookup_at: string | null })[]>`
    select *, to_char(lookup_at at time zone 'Europe/Ljubljana', 'DD. MM.') as lookup_at from products where ${base} and ${LISTS[f]}
      ${sub ? sql`and ${SUB[sub]}` : sql``}
    order by title, id`;
  const here = `/admin/online?f=${f}${sub ? `&s=${sub}` : ""}`;
  return (
    <AdminShell active="online">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      <nav className="tabs">
        {(Object.keys(LISTS) as List[]).map(k => <Link key={k} href={`/admin/online?f=${k}`} aria-current={f === k ? "page" : undefined}>{t.lists[k]} ({counts[k]})</Link>)}
      </nav>
      {f === "missing" && <nav className="tabs sub small" style={{ marginTop: -6 }}>
        {(Object.keys(SUB) as Sub[]).map(k => <Link key={k} href={`/admin/online?f=missing&s=${k}`} aria-current={sub === k ? "page" : undefined}>{t.subs[k]} ({counts[k]})</Link>)}
      </nav>}
      <p className="muted small">{t.help[sub || f]}</p>
      {products.length === 0 && <p className="box muted">{t.none}</p>}
      <div className="online-list">
        {products.map(p => (
          <OnlineItem key={p.id} t={t.card} list={f} lang={lang} back={here} p={{
            id: p.id, title: p.title, author: p.author, price: euro(p.price_cents, lang), price_raw: (p.price_cents / 100).toFixed(2).replace(".", ","), stock: p.stock, online: p.online, reviewed: p.reviewed,
            price_tbc: !!p.price_tbc, price_zero: !p.price_cents, lookup_at: p.lookup_at,
            image_url: p.image_url, description_sl: p.description_sl, description_en: p.description_en, cover_search: p.cover_search, pages: p.pages || 0, isbn: p.isbn || "", merch: p.kind === "merch",
          }} />
        ))}
      </div>
    </AdminShell>
  );
}
