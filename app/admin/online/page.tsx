import Link from "next/link";
import { sql } from "@/lib/db";
import { euro } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { Cover } from "@/components/Cover";
import { PhotoUpload } from "@/components/PhotoUpload";
import { describeWithAI, findCoverFor, saveOnline, toggleProduct, uploadPhoto } from "../actions";

export const dynamic = "force-dynamic";

const T = {
  sl: {
    title: "Na spletu", lead: "Izberi, kaj se vidi v spletni štacuni. Naslov brez slike ali opisa dopolni s fotografijo (s telefonom) ali z UI.",
    filters: { todo: "Za urediti", online: "Na spletu", hidden: "Skrito", all: "Vse" } as Record<string, string>,
    on: "Na spletu ✓", off: "Skrito", show: "Pokaži na spletu", hide: "Skrij", photo: "📷 Fotografija", cover: "Poišči naslovnico", ai: "✨ Opis z UI",
    edit: "Uredi opis", author: "Avtor", sl: "Opis (slovensko)", en: "Opis (angleško)", img: "Povezava do slike", save: "Shrani", stock: "na zalogi",
    noImg: "ni slike", noDesc: "ni opisa", noAuthor: "ni avtorja", none: "Nič za urediti. 🎉",
    msg: { cover: "Naslovnica najdena.", nocover: "Naslovnice ni bilo mogoče najti. Fotografiraj jo.", ai: "Opis napisan. Preveri ga.", noai: "UI ni uspela (je OPENAI_API_KEY nastavljen?).", saved: "Shranjeno." } as Record<string, string>,
  },
  en: {
    title: "Online stock", lead: "Choose what shows in the web shop. Fill in titles with no picture or description with a photo (from your phone) or with AI.",
    filters: { todo: "To fix", online: "On the website", hidden: "Hidden", all: "All" } as Record<string, string>,
    on: "Online ✓", off: "Hidden", show: "Show on website", hide: "Hide", photo: "📷 Photo", cover: "Find cover", ai: "✨ Description with AI",
    edit: "Edit description", author: "Author", sl: "Description (Slovenian)", en: "Description (English)", img: "Image link", save: "Save", stock: "in stock",
    noImg: "no picture", noDesc: "no description", noAuthor: "no author", none: "Nothing to fix. 🎉",
    msg: { cover: "Cover found.", nocover: "No cover found. Take a photo of it.", ai: "Description written. Check it.", noai: "AI didn't work (is OPENAI_API_KEY set?).", saved: "Saved." } as Record<string, string>,
  },
};

export default async function Online({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const lang = await adminLang();
  const t = T[lang];
  const sp = await searchParams;
  const f = ["todo", "online", "hidden", "all"].includes(sp.f || "") ? sp.f! : "todo";
  const products = await sql<Product[]>`select * from products where kind <> 'merch' and (stock > 0 or online)
    ${f === "online" ? sql`and online` : f === "hidden" ? sql`and not online` : f === "todo" ? sql`and (not online or image_url = '' or description_en = '' or author = '')` : sql``}
    order by online, (image_url = '') desc, title`;
  const msgKey = Object.keys(t.msg).find(k => sp[k]);
  return (
    <AdminShell active="online">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      {msgKey && <p className="box" role="status">{t.msg[msgKey]}</p>}
      <nav className="tabs">
        {Object.entries(t.filters).map(([k, label]) => <Link key={k} href={`/admin/online?f=${k}`} aria-current={f === k ? "page" : undefined}>{label}</Link>)}
      </nav>
      {products.length === 0 && <p className="box muted">{t.none}</p>}
      <div className="online-list">
        {products.map(p => (
          <div className="box oitem" id={`p${p.id}`} key={p.id}>
            <div className="othumb"><Cover src={p.image_url} title={p.title} author={p.author} /></div>
            <div className="obody">
              <div className="ohead">
                <b>{p.title}</b>
                <span className="muted small">{p.author || t.noAuthor} · {euro(p.price_cents, lang)} · {p.stock} {t.stock}</span>
                <span className="small">
                  {!p.image_url && <span className="tag hot">{t.noImg}</span>} {!p.description_en && <span className="tag hot">{t.noDesc}</span>}
                </span>
              </div>
              <div className="oacts">
                <form action={toggleProduct}>
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="field" value="online" />
                  <button className={`sbtn ${p.online ? "" : "dark"}`}>{p.online ? `${t.on} · ${t.hide}` : t.show}</button>
                </form>
                <PhotoUpload id={p.id} action={uploadPhoto} label={t.photo} />
                {p.isbn && !p.image_url && <form action={findCoverFor}><input type="hidden" name="id" value={p.id} /><button className="sbtn">{t.cover}</button></form>}
                <form action={describeWithAI}><input type="hidden" name="id" value={p.id} /><button className="sbtn">{t.ai}</button></form>
              </div>
              <details>
                <summary className="small">{t.edit}</summary>
                <form action={saveOnline} className="exp-form" style={{ marginTop: 10 }}>
                  <input type="hidden" name="id" value={p.id} />
                  <label>{t.author}<input className="ainput" name="author" defaultValue={p.author} /></label>
                  <label>{t.sl}<textarea className="ainput" name="description_sl" rows={3} defaultValue={p.description_sl} /></label>
                  <label>{t.en}<textarea className="ainput" name="description_en" rows={3} defaultValue={p.description_en} /></label>
                  <label>{t.img}<input className="ainput" name="image_url" defaultValue={p.image_url} /></label>
                  <button className="sbtn dark" style={{ justifySelf: "start" }}>{t.save}</button>
                </form>
              </details>
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
