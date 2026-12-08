import Link from "next/link";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { euro } from "@/lib/format";
import type { Order } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { deleteOrder, setOrderStatus } from "../actions";

export const dynamic = "force-dynamic";

export default async function Orders() {
  const lang = await adminLang();
  const a = adict(lang).ord;
  const orders = await sql<(Order & { when: string; items: { title: string; qty: number }[] })[]>`
    select o.*, to_char(o.created_at at time zone 'Europe/Ljubljana', 'DD. MM. HH24:MI') as when,
      coalesce((select json_agg(json_build_object('title', title, 'qty', qty)) from order_items where order_id = o.id), '[]') as items
    from orders o where channel = 'web' order by (status in ('done','cancelled')), id desc limit 200`;
  const next: Record<string, "ready" | "done" | undefined> = { new: "ready", paid: "ready", ready: "done" };
  return (
    <AdminShell active="orders">
      <h1>{a.title}</h1>
      <p className="lead">{lang === "sl" ? "Novo → pripravljeno (obvesti stranko) → prevzeto ali poslano." : "New → ready (email the customer) → collected or shipped."}</p>
      {orders.length === 0 && <p className="box muted">{a.empty}</p>}
      {orders.map(o => {
        const to = next[o.status];
        return (
          <div className="box" key={o.id} style={{ opacity: ["done", "cancelled"].includes(o.status) ? 0.6 : 1 }}>
            <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <h3 style={{ margin: 0 }}>#{o.id}</h3>
              <span className={`tag ${o.status}`}>{a.status[o.status] || o.status}</span>
              <span className="muted small">{o.when}</span>
              <span style={{ marginLeft: "auto" }} className="price">{euro(o.total_cents, lang)}</span>
            </div>
            <div className="cols2" style={{ marginTop: 10 }}>
              <div>
                {o.items.map((it, i) => <div key={i} className="li"><span className="grow">{it.title}</span><b>× {it.qty}</b></div>)}
              </div>
              <div className="small">
                <p style={{ margin: 0 }}><b>{o.name}</b> · <a href={`mailto:${o.email}`}>{o.email}</a>{o.phone && ` · ${o.phone}`}</p>
                <p style={{ margin: "4px 0" }}>{o.shipping === "post" ? `${a.post}: ${o.address}` : a.pickup} · {o.payment === "stripe" ? a.payCard : a.payLater}</p>
                {o.note && <p style={{ margin: 0 }}>“{o.note}”</p>}
              </div>
            </div>
            {!["done", "cancelled", "pending_payment"].includes(o.status) && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                {to && <form action={setOrderStatus}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value={to} /><button className="sbtn dark">{a.to[to]}</button></form>}
                {o.status === "ready" && <a className="sbtn" href={`mailto:${o.email}?subject=${encodeURIComponent(a.readySubject)}&body=${encodeURIComponent(a.readyBody(o.id))}`}>{a.mailReady} ✉</a>}
                <form action={setOrderStatus}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value="cancelled" /><button className="sbtn">{a.cancel}</button></form>
              </div>
            )}
            {["cancelled", "pending_payment"].includes(o.status) && (
              <form action={deleteOrder} style={{ marginTop: 10 }}><input type="hidden" name="id" value={o.id} /><button className="sbtn">{lang === "sl" ? "Izbriši" : "Delete"}</button></form>
            )}
          </div>
        );
      })}
    </AdminShell>
  );
}
