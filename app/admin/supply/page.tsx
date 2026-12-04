import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import type { Product, Supplier } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { addRequest, markOrdered, receivePO, saveSupplier, updateRequest } from "../actions";

export const dynamic = "force-dynamic";

const RS: Record<string, Record<string, string>> = {
  sl: { open: "čaka", ordered: "naročeno", arrived: "prispelo" },
  en: { open: "waiting", ordered: "ordered", arrived: "arrived" },
};

type Req = { id: number; what: string; contact: string; source: string; status: string; supplier_id: number | null; created: string };
type PO = { id: number; supplier_id: number | null; created: string; lines: { title: string; qty: number }[] };

export default async function Supply() {
  const lang = await adminLang();
  const a = adict(lang).sup;
  const [suppliers, low, requests, pos] = await Promise.all([
    sql<Supplier[]>`select * from suppliers order by name`,
    sql<Product[]>`select * from products where stock < min_stock and on_order = 0 order by author, title`,
    sql<Req[]>`select id, what, contact, source, status, supplier_id, to_char(created_at,'DD. MM.') as created from requests where status in ('open','ordered','arrived') order by status, id desc`,
    sql<PO[]>`select id, supplier_id, to_char(created_at,'DD. MM. YYYY') as created, lines from purchase_orders where status = 'ordered' order by id desc`,
  ]);
  const open = requests.filter(r => r.status === "open");
  const keys = [...new Set([...low.map(p => p.supplier_id), ...open.map(r => r.supplier_id)])];
  const groups = keys.map(k => {
    const sup = suppliers.find(s => s.id === k) || null;
    const items = low.filter(p => p.supplier_id === k).map(p => ({ product_id: p.id, title: `${p.author}: ${p.title}`, qty: Math.max(p.min_stock * 2 - p.stock, 1) }));
    const reqs = open.filter(r => r.supplier_id === k).map(r => ({ request_id: r.id, title: `${r.what} (${a.customer})`, qty: 1 }));
    const lines = [...items, ...reqs];
    const body = a.mailIntro + lines.map(l => `- ${l.title.replace(` (${a.customer})`, "")} × ${l.qty}`).join("\n") + "\n" + a.mailOutro;
    return { k, sup, lines, body };
  });
  const supName = (id: number | null) => suppliers.find(s => s.id === id)?.name || a.unassigned;

  return (
    <AdminShell active="supply">
      <h1>{a.title}</h1>
      <p className="lead">{lang === "sl" ? "Kar je pošlo in kar so stranke želele, zbrano po dobavitelju. En klik odpre pripravljeno e-pošto." : "What's sold out and what customers asked for, grouped by supplier. One click opens a ready email."}</p>

      <h2>{a.toOrder}</h2>
      {groups.length === 0 && <p className="box muted">{a.empty}</p>}
      {groups.map(g => (
        <div className="box" key={String(g.k)}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <h3>{g.sup?.name || a.unassigned}</h3>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {g.sup?.email && <a className="sbtn" href={`mailto:${g.sup.email}?subject=${encodeURIComponent(a.subject)}&body=${encodeURIComponent(g.body)}`}>{a.sendMail} ✉</a>}
              <form action={markOrdered} className="inline">
                <input type="hidden" name="supplier_id" value={g.k ?? ""} />
                <input type="hidden" name="lines" value={JSON.stringify(g.lines)} />
                <button className="sbtn dark">{a.mark}</button>
              </form>
            </div>
          </div>
          {g.lines.map((l, i) => (
            <div className="li" key={i}><span className="grow">{l.title}</span><b>× {l.qty}</b></div>
          ))}
          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>{a.draft}{!g.sup?.email && ` · ${lang === "sl" ? "dobavitelj nima e-pošte" : "supplier has no email"}`}</summary>
            <textarea className="ainput mail" readOnly defaultValue={g.body} style={{ marginTop: 8 }} />
          </details>
        </div>
      ))}

      <div className="cols2" style={{ marginTop: 28 }}>
        <div>
          <h2>{a.onTheWay}</h2>
          <div className="box">
            {pos.length === 0 && <p className="muted" style={{ margin: 0 }}>{a.none}</p>}
            {pos.map(po => (
              <div className="li" key={po.id} style={{ alignItems: "start" }}>
                <div className="grow"><b>{supName(po.supplier_id)}</b> <span className="muted small">· {po.created}</span>
                  <div className="small">{po.lines.map(l => `${l.title} ×${l.qty}`).join(" · ")}</div></div>
                <form action={receivePO}><input type="hidden" name="id" value={po.id} /><button className="sbtn">{a.received}</button></form>
              </div>
            ))}
          </div>

          <h2 style={{ marginTop: 28 }}>{a.requests}</h2>
          <div className="box">
            <form action={addRequest} className="frm" style={{ marginBottom: 12 }}>
              <div className="row">
                <input className="ainput" name="what" placeholder={a.what} required />
                <input className="ainput" name="contact" placeholder={a.who} />
                <select className="ainput" name="supplier_id" defaultValue=""><option value="">{a.assign}…</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              </div>
              <button className="sbtn dark" style={{ justifySelf: "start" }}>+ {a.addReq}</button>
            </form>
            {requests.map(r => (
              <div key={r.id} style={{ padding: "10px 0", borderBottom: "1px solid color-mix(in srgb, var(--ink) 14%, transparent)" }}>
                <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                  <span className={`tag ${r.status === "open" ? "new" : r.status === "arrived" ? "ready" : ""}`}>{RS[lang][r.status] || r.status}</span>
                  <b>{r.what}</b>
                </div>
                <div className="muted small" style={{ margin: "4px 0 8px" }}>{r.contact || "—"} · {r.created} · {r.source === "web" ? "splet" : "štacuna"}</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <form action={updateRequest} style={{ display: "flex", gap: 6 }}>
                    <input type="hidden" name="id" value={r.id} />
                    <select className="ainput" name="supplier_id" defaultValue={r.supplier_id ?? ""} style={{ width: "auto", minHeight: 36, padding: "4px 10px" }} aria-label={a.assign}><option value="">{a.assign}: —</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
                    <button className="sbtn">✓</button>
                  </form>
                  <form action={updateRequest}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="closed" /><button className="sbtn">{a.close}</button></form>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2>{a.suppliers}</h2>
          {[...suppliers, { id: 0, name: "", email: "", phone: "", notes: "", lead_days: 14 }].map(s => (
            <details className="box" key={s.id} open={s.id === 0 ? false : !s.email}>
              <summary style={{ cursor: "pointer", fontWeight: 700 }}>{s.id ? s.name : `+ ${a.addSup}`}{s.id && s.email ? ` · ${s.email}` : ""}</summary>
              <form action={saveSupplier} className="frm" style={{ marginTop: 12 }}>
                {s.id > 0 && <input type="hidden" name="id" value={s.id} />}
                <label>{a.name}<input className="ainput" name="name" defaultValue={s.name} required /></label>
                <div className="row">
                  <label>{a.email}<input className="ainput" name="email" type="email" defaultValue={s.email} /></label>
                  <label>{a.phone}<input className="ainput" name="phone" defaultValue={s.phone} /></label>
                </div>
                <label>{a.notes}<textarea className="ainput" name="notes" defaultValue={s.notes} /></label>
                <button className="sbtn dark" style={{ justifySelf: "start" }}>{a.save}</button>
              </form>
            </details>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
