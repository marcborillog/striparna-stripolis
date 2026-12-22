import Link from "next/link";
import { sql } from "@/lib/db";
import type { Product } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { saveCount } from "../../actions";

export const dynamic = "force-dynamic";

export default async function Count({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const lang = await adminLang();
  const sl = lang === "sl";
  const { saved } = await searchParams;
  const [products, [last]] = await Promise.all([
    sql<Product[]>`select * from products where kind <> 'drink' order by author, title`,
    sql<{ value: { at: string } }[]>`select value from settings where key = 'last_count'`,
  ]);
  const lastAt = last?.value?.at ? new Date(last.value.at).toLocaleDateString(sl ? "sl-SI" : "en-GB", { timeZone: "Europe/Ljubljana" }) : null;
  return (
    <AdminShell active="inventory">
      <p><Link href="/admin/inventory" className="small">← {sl ? "Zaloga" : "Inventory"}</Link></p>
      <h1>{sl ? "Inventura" : "Stock count"}</h1>
      <p className="lead">{sl
        ? "S telefonom v roki pojdi od police do police in vpiši, koliko izvodov je. Prazna polja ostanejo, kot so. Na koncu klikni Shrani. Česar ni na seznamu, dodaj z »Dodaj naslov«."
        : "Phone in hand, go shelf by shelf and type how many copies there are. Empty fields stay as they are. Tap Save at the end. Anything not on the list: add it with “Add title”."}
        {lastAt && <><br />{sl ? "Zadnja inventura" : "Last count"}: {lastAt}</>}</p>
      {saved && <p className="box" role="status" style={{ fontWeight: 600 }}>✓ {sl ? "Shranjeno. Spletna stran že kaže nove količine." : "Saved. The website already shows the new numbers."}</p>}
      <form action={saveCount}>
        <div className="box" style={{ padding: "4px 16px" }}>
          {products.map(p => (
            <label key={p.id} className="li" style={{ cursor: "text" }}>
              <span className="grow"><b>{p.title}</b> <span className="muted small">· {p.author}</span></span>
              <span className="muted small">{sl ? "bilo" : "was"} {p.stock}</span>
              <input className="ainput" name={`s_${p.id}`} type="number" inputMode="numeric" min={0} placeholder={String(p.stock)} style={{ width: 76, minHeight: 38 }} aria-label={`${p.title}: ${sl ? "število izvodov" : "copies"}`} />
            </label>
          ))}
        </div>
        <div style={{ position: "sticky", bottom: 0, background: "var(--paper)", padding: "12px 0", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button className="btn">{sl ? "Shrani inventuro" : "Save count"}</button>
          <Link className="sbtn" href="/admin/inventory/new">+ {sl ? "Dodaj naslov" : "Add title"}</Link>
        </div>
      </form>
    </AdminShell>
  );
}
