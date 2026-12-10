import Link from "next/link";
import { sql } from "@/lib/db";
import { euro } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { OnlineItem } from "@/components/OnlineItem";
import { BulkEnrich } from "@/components/BulkEnrich";

export const dynamic = "force-dynamic";

const T = {
  sl: {
    title: "Na spletu", lead: "Vsak strip uredi na mestu: fotografija, naslovnica, opis z UI. Ko je v redu, klikni »Odobri« in gre iz seznama »Za pregled«.",
    filters: { todo: "Za pregled", ready: "Skrito", online: "Na spletu", all: "Vse" } as Record<string, string>, none: "Nič za pregledati. 🎉", bulk: "✨ Naslovnica + opis za vse", bulkDoing: "UI dela…", bulkDone: "Končano. Preglej in odobri.",
    card: {
      on: "Na spletu ✓", off: "Skrito na spletu", show: "Pokaži na spletu", hide: "Skrij s spleta", photo: "📷 Fotografija", cover: "Poišči naslovnico",
      noneOnline: "Naslovnice ni na spletu → 📷 fotografiraj.", again: "Poskusi znova", ai: "✨ Opis z UI", approve: "✓ Odobri",
      edit: "Uredi besedilo", author: "Avtor", sl: "Opis (slovensko)", en: "Opis (angleško)", img: "Povezava do slike", save: "Shrani", stock: "na zalogi",
      noImg: "ni slike", noDesc: "ni opisa", noAuthor: "ni avtorja", noPages: "ni števila strani → skrito na spletu (za poštnino)", pages: "Strani",
      busyShow: "Objavljam na spletu…", busyHide: "Skrivam s spleta…", busyPhoto: "Nalagam fotografijo…", busyCover: "Iščem naslovnico…", busyAi: "✨ UI piše opis… (do 20 s)", busyApprove: "Odobravam…", busyAuto: "✨ UI išče naslovnico in piše opis… osveži čez minuto", busySave: "Shranjujem…",
      okPhoto: "✓ Fotografija naložena", okCover: "✓ Naslovnica najdena", noCover: "Naslovnice ni bilo mogoče najti", okAi: "✓ Opis napisan, preveri ga", noAi: "UI ni uspela", okSave: "✓ Shranjeno", okApprove: "✓ Odobreno", failed: "Ni uspelo, poskusi znova",
    },
  },
  en: {
    title: "Online stock", lead: "Fix each comic in place: photo, cover, AI description. When it looks good, click “Approve” and it leaves “To review”.",
    filters: { todo: "To review", ready: "Hidden", online: "On the website", all: "All" } as Record<string, string>, none: "Nothing to review. 🎉", bulk: "✨ Cover + description for all", bulkDoing: "AI working…", bulkDone: "Done. Check and approve.",
    card: {
      on: "Online ✓", off: "Hidden from website", show: "Show on website", hide: "Hide from website", photo: "📷 Photo", cover: "Find cover",
      noneOnline: "No cover online → 📷 take a photo.", again: "Try again", ai: "✨ Description with AI", approve: "✓ Approve",
      edit: "Edit text", author: "Author", sl: "Description (Slovenian)", en: "Description (English)", img: "Image link", save: "Save", stock: "in stock",
      noImg: "no picture", noDesc: "no description", noAuthor: "no author", noPages: "no page count → hidden on the website (needed for postage)", pages: "Pages",
      busyShow: "Publishing on the website…", busyHide: "Hiding from the website…", busyPhoto: "Uploading photo…", busyCover: "Searching for a cover…", busyAi: "✨ AI is writing… (up to 20 s)", busyApprove: "Approving…", busyAuto: "✨ AI is finding a cover and writing the description… refresh in a minute", busySave: "Saving…",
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
      and (${f} = 'all' or (${f} = 'online' and online) or (${f} = 'ready' and not online) or (${f} = 'todo' and (not reviewed or (kind <> 'merch' and coalesce(pages, 0) = 0))))
    order by title, id`;
  return (
    <AdminShell active="online">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      <nav className="tabs">
        {Object.entries(t.filters).map(([k, label]) => <Link key={k} href={`/admin/online?f=${k}`} aria-current={f === k ? "page" : undefined}>{label}</Link>)}
      </nav>
      {f === "todo" && <BulkEnrich ids={products.filter(p => !p.description_en || !p.image_url || !p.pages).map(p => p.id)} label={t.bulk} doing={t.bulkDoing} doneLabel={t.bulkDone} />}
      {products.length === 0 && <p className="box muted">{t.none}</p>}
      <div className="online-list">
        {products.map(p => (
          <OnlineItem key={p.id} t={t.card} inReview={f === "todo"} p={{
            id: p.id, title: p.title, author: p.author, price: euro(p.price_cents, lang), stock: p.stock, online: p.online, reviewed: p.reviewed,
            image_url: p.image_url, description_sl: p.description_sl, description_en: p.description_en, cover_search: p.cover_search, pages: p.pages || 0,
          }} />
        ))}
      </div>
    </AdminShell>
  );
}
