import Link from "next/link";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { euro } from "@/lib/format";
import type { Order } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { deleteOrder, setOrderStatus, undoShopSale, updateRequest } from "../actions";

export const dynamic = "force-dynamic";

export default async function Orders({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const lang = await adminLang();
  const a = adict(lang).ord;
  const raw = (await searchParams).c;
  const c = raw === "shop" || raw === "req" ? raw : "web";
  const [{ open }] = await sql<{ open: number }[]>`select count(*)::int as open from requests where status = 'open'`;
  const label = { ...a.tabs, req: lang === "sl" ? "Želje strank" : "Customer requests" };
  const tabs = <nav className="tabs">{(["web", "shop", "req"] as const).map(k => <Link key={k} href={`/admin/orders${k === "web" ? "" : `?c=${k}`}`} aria-current={c === k ? "page" : undefined}>{label[k]}{k === "req" && open > 0 && <span className="pill" style={{ marginLeft: 6 }}>{open}</span>}</Link>)}</nav>;
  if (c === "shop") return <ShopSales lang={lang} a={a} tabs={tabs} />;
  if (c === "req") return <Requests lang={lang} tabs={tabs} title={a.title} />;
  const orders = await sql<(Order & { when: string; items: { title: string; qty: number }[] })[]>`
    select o.*, to_char(o.created_at at time zone 'Europe/Ljubljana', 'DD. MM. HH24:MI') as when,
      coalesce((select json_agg(json_build_object('title', title, 'qty', qty)) from order_items where order_id = o.id), '[]') as items
    from orders o where channel = 'web' order by (status in ('done','cancelled')), id desc limit 200`;
  const next: Record<string, "ready" | "done" | undefined> = { new: "ready", paid: "ready", ready: "done" };
  return (
    <AdminShell active="orders">
      <h1>{a.title}</h1>
      {tabs}
      <p className="lead">{lang === "sl" ? "Novo → pripravljeno (stranka za prevzem v štacuni samodejno dobi e-pošto) → prevzeto ali poslano." : "New → ready (a customer collecting at the shop gets an email by itself) → collected or shipped."}</p>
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
                <p style={{ margin: "4px 0" }}>{o.shipping === "post" ? <>{a.post}:<br /><span style={{ whiteSpace: "pre-line" }}>{o.address}</span><br /></> : a.pickup} · {o.payment === "stripe" ? a.payCard : a.payLater}</p>
                {o.note && <p style={{ margin: 0 }}>“{o.note}”</p>}
                {(o as Order & { short?: string }).short && o.status !== "cancelled" && <p className="warns" role="alert" style={{ margin: "6px 0 0" }}><b>⚠ {lang === "sl" ? "Plačano, a ni bilo več izvoda" : "Paid, but no copy was left"}:</b> {(o as Order & { short?: string }).short}. {lang === "sl" ? "Naročite ga ali vrnite denar v Stripe." : "Order it in or refund it in Stripe."}</p>}
              </div>
            </div>
            {!["done", "cancelled", "pending_payment"].includes(o.status) && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                {to && <form action={setOrderStatus}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value={to} /><button className="sbtn dark">{a.to[to]}</button></form>}
                {/* Marked ready: a pickup order emails the customer by itself (Marc, 18 Dec 2026). The button stays to write again. */}
                {o.status === "ready" && (o as Order & { ready_mailed_at?: string | null }).ready_mailed_at && <span className="tag ok" style={{ alignSelf: "center" }}>✓ {lang === "sl" ? "stranka je dobila e-pošto" : "customer emailed"}</span>}
                {o.status === "ready" && <a className="sbtn" href={`mailto:${o.email}?subject=${encodeURIComponent(a.readySubject)}&body=${encodeURIComponent(a.readyBody(o.id))}`}>{(o as Order & { ready_mailed_at?: string | null }).ready_mailed_at ? (lang === "sl" ? "Piši znova" : "Write again") : a.mailReady} ✉</a>}
                <form action={setOrderStatus}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value="cancelled" /><button className="sbtn" data-confirm={o.payment === "stripe" && o.status !== "new" ? (lang === "sl" ? `Prekličem naročilo #${o.id}? Izvodi gredo nazaj na polico. Plačano je s kartico: denar vrnite v Stripe.` : `Cancel order #${o.id}? The copies go back on the shelf. It was paid by card: refund it in Stripe.`) : (lang === "sl" ? `Prekličem naročilo #${o.id}? Izvodi gredo nazaj na polico.` : `Cancel order #${o.id}? The copies go back on the shelf.`)}>{a.cancel}</button></form>
              </div>
            )}
            {["cancelled", "pending_payment"].includes(o.status) && (
              <form action={deleteOrder} style={{ marginTop: 10 }}><input type="hidden" name="id" value={o.id} /><button className="sbtn" data-confirm={lang === "sl" ? `Izbrišem naročilo #${o.id} za vedno?` : `Delete order #${o.id} for good?`}>{lang === "sl" ? "Izbriši" : "Delete"}</button></form>
            )}
          </div>
        );
      })}
    </AdminShell>
  );
}

/** Sales made at the till, newest first, grouped by day (last 60 days). */
async function ShopSales({ lang, a, tabs }: { lang: "sl" | "en"; a: ReturnType<typeof adict>["ord"]; tabs: React.ReactNode }) {
  const sales = await sql<{ id: number; day: string; time: string; payment: string; total_cents: number; items: { title: string; qty: number; price: number; list: number | null }[] }[]>`
    select o.id, to_char(o.created_at at time zone 'Europe/Ljubljana', 'YYYY-MM-DD') as day, to_char(o.created_at at time zone 'Europe/Ljubljana', 'HH24:MI') as time,
      o.payment, o.total_cents,
      coalesce((select json_agg(json_build_object('title', i.title, 'qty', i.qty, 'price', i.price_cents, 'list', p.price_cents)) from order_items i left join products p on p.id = i.product_id where i.order_id = o.id), '[]') as items
    from orders o where channel = 'shop' and o.status <> 'cancelled' and o.created_at > now() - interval '60 days' order by o.id desc limit 500`;
  const days = [...new Set(sales.map(x => x.day))];
  const fmtDay = (d: string) => { const t = new Date(d + "T12:00:00").toLocaleDateString(lang === "sl" ? "sl-SI" : "en-GB", { weekday: "long", day: "numeric", month: "long" }); return t[0].toUpperCase() + t.slice(1); };
  return (
    <AdminShell active="orders">
      <h1>{a.title}</h1>
      {tabs}
      {sales.length === 0 && <p className="box muted">{a.noShop}</p>}
      {days.map(d => {
        const list = sales.filter(x => x.day === d);
        const sum = (p: string) => list.filter(x => (p === "card" ? x.payment === "card" : x.payment !== "card")).reduce((t, x) => t + x.total_cents, 0);
        return (
          <div className="box" key={d}>
            <div style={{ display: "flex", gap: 12, alignItems: "baseline", flexWrap: "wrap", marginBottom: 8 }}>
              <h3 style={{ margin: 0 }}>{fmtDay(d)}</h3>
              <span className="muted small">{a.cash} {euro(sum("cash"), lang)} · {a.card} {euro(sum("card"), lang)}</span>
              <span style={{ marginLeft: "auto" }} className="price">{a.day} {euro(sum("cash") + sum("card"), lang)}</span>
            </div>
            {list.map(x => (
              <div className="li" key={x.id} style={{ gap: 10 }}>
                <span className="muted small" style={{ width: 44 }}>{x.time}</span>
                <span className="grow">{x.items.map(i => `${i.title}${i.qty > 1 ? ` × ${i.qty}` : ""}${i.list && i.list !== i.price ? ` (${euro(i.price, lang)}, ${a.list} ${euro(i.list, lang)})` : ""}`).join(", ")}</span>
                <span className="tag">{x.payment === "card" ? `💳 ${a.card}` : `💶 ${a.cash}`}</span>
                <b style={{ width: 80, textAlign: "right" }}>{euro(x.total_cents, lang)}</b>
                <form action={undoShopSale} title={a.undoHint}><input type="hidden" name="id" value={x.id} /><button className="sbtn" data-confirm={lang === "sl" ? "Razveljavim to prodajo? Izvodi gredo nazaj na polico." : "Undo this sale? The copies go back on the shelf."}>{a.undo}</button></form>
              </div>
            ))}
          </div>
        );
      })}
    </AdminShell>
  );
}

/** Titles customers asked for (sold out on the website, or noted in the shop): order them in, then tell the customer. */
async function Requests({ lang, tabs, title }: { lang: "sl" | "en"; tabs: React.ReactNode; title: string }) {
  const sl = lang === "sl";
  const rows = await sql<{ id: number; what: string; contact: string; source: string; status: string; when: string }[]>`
    select id, what, contact, source, status, to_char(created_at at time zone 'Europe/Ljubljana', 'DD. MM. YYYY') as when
    from requests where status <> 'closed' or created_at > now() - interval '60 days'
    order by (status = 'closed'), (status = 'arrived'), id desc limit 200`;
  const st: Record<string, string> = sl
    ? { open: "Nova", ordered: "Naročeno", arrived: "Prispelo", closed: "Zaključeno" }
    : { open: "New", ordered: "Ordered", arrived: "Arrived", closed: "Done" };
  const next: Record<string, [string, string] | undefined> = {
    open: ["ordered", sl ? "Naročeno pri dobavitelju →" : "Ordered from supplier →"],
    ordered: ["arrived", sl ? "Prispelo →" : "Arrived →"],
    arrived: ["closed", sl ? "Stranka obveščena ✓" : "Customer told ✓"],
  };
  const mail = (contact: string) => /@/.test(contact) ? contact.match(/[^\s<>,;]+@[^\s<>,;]+/)?.[0] : undefined;
  return (
    <AdminShell active="orders">
      <h1>{title}</h1>
      {tabs}
      <p className="lead">{sl ? "Stripi, ki so jih stranke želele (razprodano na spletu ali zapisano v štacuni). Naroči → prispelo → obvesti stranko." : "Comics customers asked for (sold out on the website, or noted in the shop). Order it → it arrives → tell the customer."}</p>
      {rows.length === 0 && <p className="box muted">{sl ? "Ni želja." : "No requests."}</p>}
      {rows.map(r => {
        const to = next[r.status];
        const m = mail(r.contact);
        return (
          <div className="box li" key={r.id} style={{ gap: 12, flexWrap: "wrap", opacity: r.status === "closed" ? 0.6 : 1 }}>
            <div className="grow">
              <b>{r.what}</b><br />
              <span className="small muted">{r.when} · {r.source === "web" ? (sl ? "splet" : "website") : (sl ? "štacuna" : "shop")} · </span>
              <span className="small">{m ? <a href={`mailto:${m}?subject=${encodeURIComponent(r.what)}`}>{r.contact}</a> : r.contact || "—"}</span>
            </div>
            <span className={`tag${r.status === "open" ? " hot" : ""}`}>{st[r.status] ?? r.status}</span>
            {to && <form action={updateRequest}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={to[0]} /><button className="sbtn dark">{to[1]}</button></form>}
            {r.status !== "closed" && <form action={updateRequest}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="closed" /><button className="sbtn" data-confirm={sl ? "Zaprem to željo brez naročila?" : "Close this request without ordering it?"}>{sl ? "Zapri" : "Close"}</button></form>}
          </div>
        );
      })}
    </AdminShell>
  );
}
