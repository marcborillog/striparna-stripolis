import Link from "next/link";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { euro } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { Cover } from "@/components/Cover";
import { dismissDup, mergeProducts, toggleProduct } from "../actions";
import { norm, similarity } from "@/lib/match";

export const dynamic = "force-dynamic";

export default async function Inventory({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const lang = await adminLang();
  const a = adict(lang).inv;
  const { q = "", show = "" } = await searchParams;
  const like = `%${q.trim()}%`;
  const [products, [dismissedRow]] = await Promise.all([
    sql<Product[]>`select * from products
      where kind <> 'drink' and (${q.trim()} = '' or author ilike ${like} or title ilike ${like} or (length(${q.replace(/[^0-9Xx]/g, "")}) >= 10 and replace(isbn, '-', '') = ${q.replace(/[^0-9Xx]/g, "")}))
      ${show === "low" ? sql`and stock < min_stock` : show === "in" ? sql`and stock > 0` : sql``}
      order by (stock < min_stock) desc, author, title`,
    sql<{ value: string[] }[]>`select value from settings where key = 'dup_dismissed'`,
  ]);
  // Pairs someone marked "not the same comic" (the X) never come back.
  const dismissed = new Set(dismissedRow?.value ?? []);
  // Same comic entered twice? Same ISBN, or the same title with the same volume number.
  const dups: [Product, Product][] = [];
  // Clearly different books: two different ISBNs, another volume number (field or title), or another format.
  const vol = (p: Product) => (p.volume ? String(p.volume) : "") || norm(p.title).num;
  const differ = (x: Product, y: Product) => (!!x.isbn && !!y.isbn && x.isbn !== y.isbn) || vol(x) !== vol(y) || (!!x.format && !!y.format && x.format !== y.format);
  if (!q.trim() && !show) {
    for (let i = 0; i < products.length; i++) for (let j = i + 1; j < products.length; j++) {
      const x = products[i], y = products[j];
      if (dismissed.has(`${Math.min(x.id, y.id)}-${Math.max(x.id, y.id)}`)) continue;
      if ((x.isbn && x.isbn === y.isbn) || (!differ(x, y) && similarity(x.title, y.title) >= 0.85)) dups.push(x.id < y.id ? [x, y] : [y, x]);
    }
  }
  const back = new URLSearchParams({ ...(q.trim() ? { q: q.trim() } : {}), ...(show ? { show } : {}) }).toString();
  return (
    <AdminShell active="inventory">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap" }}>
        <div><h1>{a.title}</h1><p className="lead">{a.hint}</p></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><Link className="sbtn" href="/admin/inventory/count">{lang === "sl" ? "Inventura" : "Stock count"}</Link><Link className="btn" href="/admin/inventory/new">+ {a.add}</Link></div>
      </div>
      <form style={{ display: "flex", gap: 8, margin: "4px 0 18px", flexWrap: "wrap" }}>
        <input className="ainput" name="q" defaultValue={q} placeholder={a.search} style={{ maxWidth: 360 }} />
        {show && <input type="hidden" name="show" value={show} />}
        <button className="sbtn dark">{a.search}</button>
        <span style={{ display: "inline-flex", gap: 4 }}>
          {([["", lang === "sl" ? "Vse" : "All"], ["in", lang === "sl" ? "Na zalogi" : "In stock"], ["low", lang === "sl" ? "Pošlo" : "Sold out"]] as const).map(([k, label]) => {
            const qs = new URLSearchParams({ ...(q.trim() ? { q: q.trim() } : {}), ...(k ? { show: k } : {}) }).toString();
            return <Link key={k} className={`sbtn${show === k ? " dark" : ""}`} href={`/admin/inventory${qs ? `?${qs}` : ""}`} aria-current={show === k ? "true" : undefined}>{label}</Link>;
          })}
          {/* Restock: what's missing, the Pinceel stock check and the order carts (Marc, 16 Dec 2026). */}
          <Link className="sbtn restock" href="/admin/supply">↻ {lang === "sl" ? "Naroči (restock)" : "Restock"}</Link>
        </span>
      </form>
      {dups.length > 0 && (
        <div className="warns" style={{ marginBottom: 18 }}>
          <b className="small">{lang === "sl" ? "Morda isti strip dvakrat" : "Possibly the same comic twice"}</b>
          {dups.map(([k, d]) => (
            <form action={mergeProducts} key={`${k.id}-${d.id}`} className="li small">
              <input type="hidden" name="keep" value={k.id} /><input type="hidden" name="drop" value={d.id} />
              <span className="grow">«{k.title}» ({k.stock}) = «{d.title}» ({d.stock})</span>
              <button className="sbtn" formAction={dismissDup} title={lang === "sl" ? "Ni isti strip: skrij to opozorilo" : "Not the same comic: hide this warning"} aria-label={lang === "sl" ? "Ni isti strip" : "Not the same comic"}>✕ {lang === "sl" ? "Ni isti" : "Not the same"}</button>
              <button className="sbtn" data-confirm={lang === "sl" ? `Združim? «${d.title}» se izbriše, njegova zaloga in prodaje gredo k «${k.title}».` : `Merge? “${d.title}” is deleted; its stock and sales move to “${k.title}”.`}>{lang === "sl" ? "Združi" : "Merge"}</button>
            </form>
          ))}
        </div>
      )}
      <div style={{ overflowX: "auto" }}>
        <table className="tbl stack">
          <thead><tr><th></th><th>{a.title_}</th><th className="num">{a.price}</th><th>{a.stock}</th><th>{a.online}</th><th></th></tr></thead>
          <tbody>
            {products.map(p => (
              <tr key={p.id} id={`p${p.id}`}>
                <td className="thumb"><Cover src={p.image_url} title={p.title} author={p.author} /></td>
                <td><b>{p.title}</b>{p.volume ? <span className="tag" style={{ marginLeft: 6 }}>Vol. {p.volume}</span> : null}{p.format === "complete" ? <span className="tag" style={{ marginLeft: 6 }}>{lang === "sl" ? "Integral" : "Complete"}</span> : p.format === "boxset" ? <span className="tag" style={{ marginLeft: 6 }}>Box set</span> : null}<br /><span className="muted small">{p.author}</span></td>
                <td className="num">{euro(p.price_cents, lang)}{p.price_tbc && <><br /><span className="muted small" title="Estimated list price, check the printed price">to confirm</span></>}</td>
                <td>
                  <b className={p.stock < p.min_stock ? "out" : ""} style={{ fontVariantNumeric: "tabular-nums" }}>{p.stock}</b>
                  {p.on_order > 0 && <span className="tag" style={{ marginLeft: 8 }}>+{p.on_order} {a.onOrder}</span>}
                </td>
                <td>
                  <form action={toggleProduct}>
                    <input type="hidden" name="id" value={p.id} /><input type="hidden" name="field" value="online" /><input type="hidden" name="back" value={`/admin/inventory${back ? `?${back}` : ""}`} />
                    <button className="sbtn" aria-pressed={p.online}>{p.online ? "✓" : "—"}</button>
                  </form>
                </td>
                <td><Link className="sbtn" href={`/admin/inventory/${p.id}${back ? `?back=${encodeURIComponent(back)}` : ""}`}>{a.edit}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
