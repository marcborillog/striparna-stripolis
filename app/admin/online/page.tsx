import Link from "next/link";
import { sql } from "@/lib/db";
import { euro } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { OnlineItem } from "@/components/OnlineItem";

export const dynamic = "force-dynamic";

const T = {
  sl: {
    title: "Na spletu", lead: "Vsak strip uredi na mestu: fotografija, naslovnica, opis z UI. Ko je v redu, klikni »Odobri« in gre iz seznama »Za pregled«.",
    filters: { todo: "Za pregled", ready: "Odobreno, skrito", online: "Na spletu", all: "Vse" } as Record<string, string>, none: "Nič za pregledati. 🎉",
    card: {
      on: "Na spletu ✓", off: "Skrito na spletu", show: "Pokaži na spletu", hide: "Skrij s spleta", photo: "📷 Fotografija", cover: "Poišči naslovnico",
      noneOnline: "Naslovnice ni na spletu → 📷 fotografiraj.", again: "Poskusi znova", ai: "✨ Opis z UI", approve: "✓ Odobri",
      edit: "Uredi besedilo", author: "Avtor", sl: "Opis (slovensko)", en: "Opis (angleško)", img: "Povezava do slike", save: "Shrani", stock: "na zalogi",
      noImg: "ni slike", noDesc: "ni opisa", noAuthor: "ni avtorja",
      busyShow: "Objavljam na spletu…", busyHide: "Skrivam s spleta…", busyPhoto: "Nalagam fotografijo…", busyCover: "Iščem naslovnico…", busyAi: "✨ UI piše opis… (do 20 s)", busyApprove: "Odobravam…", busySave: "Shranjujem…",
      okPhoto: "✓ Fotografija naložena", okCover: "✓ Naslovnica najdena", noCover: "Naslovnice ni bilo mogoče najti", okAi: "✓ Opis napisan, preveri ga", noAi: "UI ni uspela", okSave: "✓ Shranjeno", okApprove: "✓ Odobreno", failed: "Ni uspelo, poskusi znova",
    },
  },
  en: {
    title: "Online stock", lead: "Fix each comic in place: photo, cover, AI description. When it looks good, click “Approve” and it leaves “To review”.",
    filters: { todo: "To review", ready: "Approved, hidden", online: "On the website", all: "All" } as Record<string, string>, none: "Nothing to review. 🎉",
    card: {
      on: "Online ✓", off: "Hidden from website", show: "Show on website", hide: "Hide from website", photo: "📷 Photo", cover: "Find cover",
      noneOnline: "No cover online → 📷 take a photo.", again: "Try again", ai: "✨ Description with AI", approve: "✓ Approve",
      edit: "Edit text", author: "Author", sl: "Description (Slovenian)", en: "Description (English)", img: "Image link", save: "Save", stock: "in stock",
      noImg: "no picture", noDesc: "no description", noAuthor: "no author",
      busyShow: "Publishing on the website…", busyHide: "Hiding from the website…", busyPhoto: "Uploading photo…", busyCover: "Searching for a cover…", busyAi: "✨ AI is writing… (up to 20 s)", busyApprove: "Approving…", busySave: "Saving…",
      okPhoto: "✓ Photo uploaded", okCover: "✓ Cover found", noCover: "No cover found", okAi: "✓ Description written, check it", noAi: "AI didn't work", okSave: "✓ Saved", okApprove: "✓ Approved", failed: "Didn't work, try again",
    },
  },
};

export default async function Online({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const lang = await adminLang();
  const t = T[lang];
  const f = ["todo", "ready", "online", "all"].includes((await searchParams).f || "") ? (await searchParams).f! : "todo";
  // Fixed order (title), so cards never change place while you work on them.
  const products = await sql<(Product & { reviewed: boolean; cover_search: string })[]>`
    select * from products where kind <> 'merch' and (stock > 0 or online)
      and (${f} = 'all' or (${f} = 'online' and online) or (${f} = 'ready' and reviewed and not online) or (${f} = 'todo' and not reviewed))
    order by title, id`;
  return (
    <AdminShell active="online">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      <nav className="tabs">
        {Object.entries(t.filters).map(([k, label]) => <Link key={k} href={`/admin/online?f=${k}`} aria-current={f === k ? "page" : undefined}>{label}</Link>)}
      </nav>
      {products.length === 0 && <p className="box muted">{t.none}</p>}
      <div className="online-list">
        {products.map(p => (
          <OnlineItem key={p.id} t={t.card} inReview={f === "todo"} p={{
            id: p.id, title: p.title, author: p.author, price: euro(p.price_cents, lang), stock: p.stock, online: p.online, reviewed: p.reviewed,
            image_url: p.image_url, description_sl: p.description_sl, description_en: p.description_en, cover_search: p.cover_search,
          }} />
        ))}
      </div>
    </AdminShell>
  );
}
