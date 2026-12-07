import Link from "next/link";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { euro } from "@/lib/format";
import type { Product, Supplier } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { Cover } from "@/components/Cover";
import { adjustStock, toggleProduct } from "../actions";

export const dynamic = "force-dynamic";

export default async function Inventory({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const lang = await adminLang();
  const a = adict(lang).inv;
  const { q = "", show = "" } = await searchParams;
  const like = `%${q.trim()}%`;
  const [products, suppliers] = await Promise.all([
    sql<Product[]>`select * from products
      where (${q.trim()} = '' or author ilike ${like} or title ilike ${like})
      ${show === "low" ? sql`and stock < min_stock` : sql``}
      order by (stock < min_stock) desc, author, title`,
    sql<Supplier[]>`select * from suppliers order by name`,
  ]);
  const supName = (id: number | null) => suppliers.find(s => s.id === id)?.name || a.none;
  return (
    <AdminShell active="inventory">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap" }}>
        <div><h1>{a.title}</h1><p className="lead">{a.hint}</p></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><Link className="sbtn" href="/admin/inventory/count">{lang === "sl" ? "Inventura" : "Stock count"}</Link><Link className="btn" href="/admin/inventory/new">+ {a.add}</Link></div>
      </div>
      <form style={{ display: "flex", gap: 8, margin: "4px 0 18px", flexWrap: "wrap" }}>
        <input className="ainput" name="q" defaultValue={q} placeholder={a.search} style={{ maxWidth: 360 }} />
        <button className="sbtn dark">{a.search}</button>
        <Link className="sbtn" href={show === "low" ? "/admin/inventory" : "/admin/inventory?show=low"} aria-current={show === "low" ? "true" : undefined}>{show === "low" ? "✓ " : ""}{lang === "sl" ? "Samo pošlo" : "Sold out only"}</Link>
      </form>
      <div style={{ overflowX: "auto" }}>
        <table className="tbl stack">
          <thead><tr><th></th><th>{a.title_}</th><th className="num">{a.price}</th><th>{a.stock}</th><th>{a.supplier}</th><th>{a.online}</th><th></th></tr></thead>
          <tbody>
            {products.map(p => (
              <tr key={p.id}>
                <td className="thumb"><Cover src={p.image_url} title={p.title} author={p.author} /></td>
                <td><b>{p.title}</b><br /><span className="muted small">{p.author}</span></td>
                <td className="num">{euro(p.price_cents, lang)}{p.price_tbc && <><br /><span className="muted small" title="Estimated list price, check the printed price">to confirm</span></>}</td>
                <td>
                  <form action={adjustStock} className="stepper">
                    <input type="hidden" name="id" value={p.id} />
                    <button name="delta" value="-1" aria-label={a.sold} title={a.sold}>−</button>
                    <b className={p.stock < p.min_stock ? "out" : ""}>{p.stock}</b>
                    <button name="delta" value="1" aria-label="+1">+</button>
                  </form>
                  {p.on_order > 0 && <span className="tag" style={{ marginLeft: 8 }}>+{p.on_order} {a.onOrder}</span>}
                </td>
                <td className="small">{supName(p.supplier_id)}</td>
                <td>
                  <form action={toggleProduct}>
                    <input type="hidden" name="id" value={p.id} /><input type="hidden" name="field" value="online" />
                    <button className="sbtn" aria-pressed={p.online}>{p.online ? "✓" : "—"}</button>
                  </form>
                </td>
                <td><Link className="sbtn" href={`/admin/inventory/${p.id}`}>{a.edit}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
