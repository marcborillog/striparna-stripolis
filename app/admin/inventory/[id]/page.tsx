import Link from "next/link";
import { AiFill } from "@/components/AiFill";
import { CoverPreview } from "@/components/CoverPreview";
import { FormatFields } from "@/components/FormatFields";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import type { Product, Supplier } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { deleteProduct, saveProduct } from "../../actions";

export const dynamic = "force-dynamic";

export const maxDuration = 60;

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ back?: string; err?: string }> }) {
  const { id } = await params;
  const { back = "", err = "" } = await searchParams;
  const list = back.startsWith("/admin/") ? back : `/admin/inventory${back ? `?${back}` : ""}`;
  const lang = await adminLang();
  const a = adict(lang).inv;
  const suppliers = await sql<Supplier[]>`select * from suppliers order by name`;
  let p: Partial<Product> = { title: "", author: "", price_cents: 0, lang: "", kind: "comic", badge: "new", stock: 1, min_stock: 1, online: true, featured: false, description_sl: "", description_en: "", image_url: "", slug: "" };
  if (id !== "new") {
    const [row] = await sql<Product[]>`select * from products where id = ${Number(id) || 0}`;
    if (!row) notFound();
    p = row;
  }
  return (
    <AdminShell active="inventory">
      <p><Link className="link-arrow" href={list}>← {a.title}</Link></p>
      <h1 style={{ margin: "14px 0 20px" }}>{p.title || a.add}</h1>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,180px) minmax(0,1fr)", gap: 28, alignItems: "start" }}>
        <div style={{ position: "sticky", top: 20 }}><CoverPreview src={p.image_url || ""} title={p.title || "?"} author={p.author || ""} /></div>
        <form action={saveProduct} className="frm box">
          {p.id && <input type="hidden" name="id" value={p.id} />}
          <input type="hidden" name="back" value={back} />
          {p.id && <input type="hidden" name="stock_was" value={p.stock ?? 0} />}
          {err === "price" && <p className="warns small" role="alert">{lang === "sl" ? "Cene nismo razumeli, nič ni shranjeno. Vpišite jo kot 12,99." : "We couldn't read the price, nothing was saved. Type it like 12.99."}</p>}
          <div className="row">
            <label>{a.title_} *<input className="ainput" name="title" defaultValue={p.title} required /></label>
            <label>{a.author} *<input className="ainput" name="author" defaultValue={p.author} /></label>
            <label>{a.lang} *<select className="ainput" name="lang" defaultValue={p.lang || ""}><option value="" disabled>{lang === "sl" ? "Izberi…" : "Choose…"}</option><option value="sl">SL</option><option value="en">EN</option><option value="-">—</option></select></label>
          </div>
          <FormatFields lang={lang} format={p.format || ""} volume={p.volume ?? null} />
          <div className="row">
            <label>{a.price}<input className="ainput" name="price" inputMode="decimal" pattern="[0-9 .,€]*[0-9][0-9 .,€]*" title={lang === "sl" ? "Npr. 12,99" : "E.g. 12.99"} defaultValue={p.price_cents ? (p.price_cents / 100).toFixed(2) : ""} /></label>
            <label>{a.stock}<input className="ainput" name="stock" type="number" min="0" defaultValue={p.stock} /></label>
            <label>{a.min}<input className="ainput" name="min_stock" type="number" min="0" defaultValue={p.min_stock} /></label>
          </div>
          <div className="row">
            <label>{a.cost}<input className="ainput" name="cost" inputMode="decimal" pattern="[0-9 .,€]*[0-9][0-9 .,€]*" defaultValue={p.cost_cents != null ? (p.cost_cents / 100).toFixed(2) : ""} /></label>
            <label>{a.isbn}<input className="ainput" name="isbn" inputMode="numeric" defaultValue={p.isbn || ""} /></label>
          </div>
          <div className="row">
            <label>{a.pages}<input className="ainput" name="pages" type="number" min="0" defaultValue={p.pages ?? ""} /></label>
            <label>{lang === "sl" ? "Založba" : "Publisher"}<input className="ainput" name="publisher" defaultValue={p.publisher || ""} /></label>
          </div>
          <div className="row">
            <label>{lang === "sl" ? "Kategorija" : "Category"}<select className="ainput" name="kind" defaultValue={p.kind} title={lang === "sl" ? "Otroški: gre v razdelek Za otroke. Ostalo: ni knjiga (majice, plakati…), ne šteje med stripe." : "Children's: goes to the Kids section of the website. Other: not a book (T-shirts, posters…), left out of comic lists."}>
              <option value="comic">{lang === "sl" ? "Strip" : "Comic"}</option><option value="kids">{lang === "sl" ? "Otroški strip / knjiga" : "Children's comic / book"}</option><option value="merch">{lang === "sl" ? "Ostalo (ni knjiga)" : "Other (not a book)"}</option></select></label>
            <label>{a.badge}<select className="ainput" name="badge" defaultValue={p.badge}><option value="">—</option><option value="new">Novo / New</option><option value="signed">Podpisano / Signed</option><option value="award">Zlatirepec</option><option value="nominee">Nominacija</option><option value="set">Komplet / Set</option><option value="rare">Razprodano / Out of print</option></select></label>
            <label>{a.supplier}<select className="ainput" name="supplier_id" defaultValue={p.supplier_id ?? ""}><option value="">—</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          </div>
          <label>{a.image}<input className="ainput" name="image_url" defaultValue={p.image_url} placeholder="https://…" /></label>
          <label>{a.descSl}<textarea className="ainput" name="description_sl" defaultValue={p.description_sl} /></label>
          <label>{a.descEn}<textarea className="ainput" name="description_en" defaultValue={p.description_en} /></label>
          <label>{a.slug}<input className="ainput" name="slug" defaultValue={p.slug} /></label>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
            <label className="chk"><input type="checkbox" name="online" defaultChecked={p.online} />{a.online}</label>
            <label className="chk"><input type="checkbox" name="featured" defaultChecked={p.featured} />{a.featured}</label>
            <label className="chk" title={lang === "sl" ? "Izdal Stripolis / Striparna" : "Published by Stripolis / Striparna"}><input type="checkbox" name="house" defaultChecked={!!p.house} />{lang === "sl" ? "Naša izdaja" : "Our own edition"}</label>
          </div>
          <AiFill lang={lang} auto={id === "new"} />
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between", flexWrap: "wrap" }}>
            <button className="btn">{a.save}</button>
            {p.id && <button className="sbtn" formAction={deleteProduct} formNoValidate data-confirm={lang === "sl" ? `Izbrišem »${p.title}« za vedno?` : `Delete “${p.title}” for good?`}>{a.del}</button>}
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
