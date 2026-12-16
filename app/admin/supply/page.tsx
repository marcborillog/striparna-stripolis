import Link from "next/link";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import type { Product, Supplier } from "@/lib/types";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { mailFrom, mailReady } from "@/lib/mail";
import { mailLang, orderMail, type Line } from "@/lib/order-mail";
import { addPinceelInStock, addRequest, addToCart, checkPinceel, markSent, receivePO, saveSupplier, sendOrder, updateCart, updateRequest } from "../actions";

export const dynamic = "force-dynamic";
// The Pinceel stock check looks up every missing title on pinceel.be: give it time.
export const maxDuration = 60;

const T = {
  sl: {
    lead: "Kar manjka, daš v košarico dobavitelja. Ko je košarica pripravljena, jo pošlješ po e-pošti. Ko paket pride, potrdiš prejem in zaloga se posodobi sama.",
    missing: "Manjka", missingHint: "Pošlo ali pod minimumom, in želje strank.", add: "V košarico", addAny: "Dodaj katerikoli naslov", addAnyPh: "Avtor: naslov (ali ISBN)",
    carts: "Košarice za naročilo", noCarts: "Košarice so prazne. Dodaj naslove iz seznama »Manjka«.", qty: "Kol.", remove: "Odstrani", saveQty: "Shrani količine",
    to: "Za", subject: "Zadeva", body: "Sporočilo", confirm: (e: string) => `Da, pošlji to naročilo na ${e}`, send: "Pošlji naročilo",
    noEmail: "Dobavitelj nima e-pošte. Vpiši jo spodaj pod Dobavitelji.", mailOff: "Pošiljanje iz štacune še ni nastavljeno (Zoho). Odpri v svoji e-pošti in nato označi kot poslano.",
    openMail: "Odpri v e-pošti", sentOther: "Poslal sem drugače, označi kot naročeno", from: "Pošlje",
    onTheWay: "Na poti", got: "Prišlo", confirmRcv: "Potrdi prejem in dodaj na polico", sentAt: "poslano",
    errConfirm: "Za pošiljanje obkljukaj potrditev.", errSend: "E-pošte ni bilo mogoče poslati. Nič ni bilo označeno kot naročeno.", errNoEmail: "Dobavitelj nima e-pošte.",
    okSent: "Naročilo je poslano. Je med »Na poti«.", discount: "Rabat %", web: "splet", shop: "štacuna",
  },
  en: {
    lead: "Put what's missing into a supplier's cart. When the cart is ready, email it. When the parcel arrives, confirm it and the stock updates itself.",
    missing: "Missing", missingHint: "Sold out or below minimum, plus customer requests.", add: "Add to cart", addAny: "Add any title", addAnyPh: "Author: title (or ISBN)",
    carts: "Order carts", noCarts: "No carts yet. Add titles from the Missing list.", qty: "Qty", remove: "Remove", saveQty: "Save quantities",
    to: "To", subject: "Subject", body: "Message", confirm: (e: string) => `Yes, send this order to ${e}`, send: "Send order",
    noEmail: "This supplier has no email. Add it below under Suppliers.", mailOff: "Sending from the shop isn't set up yet (Zoho). Open it in your email app, then mark it as sent.",
    openMail: "Open in email app", sentOther: "I sent it another way, mark as ordered", from: "From",
    onTheWay: "On the way", got: "Arrived", confirmRcv: "Confirm delivery and add to shelf", sentAt: "sent",
    errConfirm: "Tick the confirmation box to send.", errSend: "The email couldn't be sent. Nothing was marked as ordered.", errNoEmail: "This supplier has no email.",
    okSent: "Order sent. It's now under On the way.", discount: "Discount %", web: "web", shop: "shop",
  },
};

type Req = { id: number; what: string; contact: string; source: string; status: string; supplier_id: number | null; created: string };
type PO = { id: number; supplier_id: number | null; status: string; created: string; sent: string | null; lines: Line[] };

export default async function Supply({ searchParams }: { searchParams: Promise<{ err?: string; sent?: string }> }) {
  const sp = await searchParams;
  const lang = await adminLang();
  const a = adict(lang).sup;
  const t = T[lang];
  const RS: Record<string, string> = lang === "sl" ? { open: "čaka", ordered: "naročeno", arrived: "prispelo" } : { open: "waiting", ordered: "ordered", arrived: "arrived" };
  const [suppliers, low, requests, pos, [pinRow]] = await Promise.all([
    sql<Supplier[]>`select * from suppliers order by name`,
    sql<Product[]>`select * from products where stock < min_stock and on_order = 0 order by author, title`,
    sql<Req[]>`select id, what, contact, source, status, supplier_id, to_char(created_at,'DD. MM.') as created from requests where status in ('open','ordered','arrived') order by status, id desc`,
    sql<PO[]>`select id, supplier_id, status, to_char(created_at,'DD. MM. YYYY') as created, to_char(sent_at,'DD. MM. YYYY') as sent, lines from purchase_orders where status in ('draft','ordered') order by id desc`,
    sql<{ value: { at: string; items: Record<string, { state: string; price_cents: number | null }> } }[]>`select value from settings where key = 'pinceel_check'`,
  ]);
  // Last Pinceel stock check (button under Missing): what they have on the shelf right now.
  const pin = pinRow?.value;
  const pinOf = (id: number) => pin?.items?.[String(id)];
  const carts = pos.filter(p => p.status === "draft");
  const onWay = pos.filter(p => p.status === "ordered");
  const inCart = new Set(carts.flatMap(c => c.lines.map(l => (l.product_id ? `p${l.product_id}` : l.request_id ? `r${l.request_id}` : ""))));
  const openReqs = requests.filter(r => r.status === "open" && !inCart.has(`r${r.id}`));
  const rank = (id: number) => ({ stock: 0, nostock: 1, absent: 2, error: 2 } as Record<string, number>)[pinOf(id)?.state || ""] ?? 3;
  const missing = low.filter(p => !inCart.has(`p${p.id}`)).sort((x, y) => rank(x.id) - rank(y.id));
  const pinInStock = missing.filter(p => pinOf(p.id)?.state === "stock");
  const sl = lang === "sl";
  const pinAt = pin?.at ? new Date(pin.at).toLocaleString(sl ? "sl-SI" : "en-GB", { timeZone: "Europe/Ljubljana", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  const PinTag = ({ id }: { id: number }) => {
    const h = pinOf(id);
    if (!h) return null;
    const price = h.price_cents ? ` · ${(h.price_cents / 100).toFixed(2).replace(".", ",")} €` : "";
    if (h.state === "stock") return <span className="tag pin-ok">Pinceel: {sl ? "na zalogi" : "in stock"}{price}</span>;
    if (h.state === "nostock") return <span className="tag pin-no">Pinceel: {sl ? "ni na zalogi" : "not in stock"}</span>;
    if (h.state === "absent") return <span className="tag">{sl ? "ni pri Pinceelu" : "not at Pinceel"}</span>;
    return <span className="tag">Pinceel: ?</span>;
  };
  const sup = (id: number | null) => suppliers.find(s => s.id === id);
  const supName = (id: number | null) => sup(id)?.name || a.unassigned;
  const ready = mailReady();
  const err = sp.err === "confirm" ? t.errConfirm : sp.err === "send" ? t.errSend : sp.err === "noemail" ? t.errNoEmail : "";

  const SupplierSelect = ({ value }: { value: number | null }) => (
    <select className="ainput" name="supplier_id" defaultValue={value ?? ""} aria-label={a.assign} style={{ width: "auto", minHeight: 36, padding: "4px 10px" }}>
      <option value="">{a.unassigned}</option>
      {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  );

  return (
    <AdminShell active="supply">
      <nav className="tabs">
        <Link href="/admin/orders">{lang === "sl" ? "Stranke (splet)" : "Customers (web)"}</Link>
        <Link href="/admin/supply" aria-current="page">{lang === "sl" ? "Dobavitelji" : "Suppliers"}</Link>
      </nav>
      <h1>{a.title}</h1>
      <p className="lead">{t.lead}</p>
      {err && <p className="box" role="alert" style={{ borderColor: "var(--red, #b3261e)" }}>{err}</p>}
      {sp.sent && <p className="box" role="status">{t.okSent}</p>}

      <h2>{t.carts}</h2>
      {carts.length === 0 && <p className="box muted">{t.noCarts}</p>}
      {carts.map(c => {
        const s = sup(c.supplier_id);
        const mail = orderMail(c.lines, mailLang(s?.name));
        return (
          <div className="box" key={c.id} id={`po${c.id}`}>
            <h3 style={{ marginTop: 0 }}>{supName(c.supplier_id)}</h3>
            <form action={updateCart}>
              <input type="hidden" name="id" value={c.id} />
              {c.lines.map((l, i) => (
                <div className="li" key={i}>
                  <span className="grow">{l.title}{l.isbn && <span className="muted small"> · ISBN {l.isbn}</span>}</span>
                  <input className="ainput" name={`q_${i}`} type="number" min="0" max="99" defaultValue={l.qty} aria-label={t.qty} style={{ width: 70, minHeight: 36, padding: "4px 8px" }} />
                  <button className="sbtn" name="remove" value={i} aria-label={`${t.remove}: ${l.title}`}>✕</button>
                </div>
              ))}
              <button className="sbtn" style={{ marginTop: 10 }}>{t.saveQty}</button>
            </form>

            <form action={sendOrder} className="frm" style={{ marginTop: 16 }}>
              <input type="hidden" name="id" value={c.id} />
              <div className="small muted">{t.from}: {ready ? mailFrom() : "—"} · {t.to}: {s?.email || "—"}</div>
              <label>{t.subject}<input className="ainput" name="subject" defaultValue={mail.subject} /></label>
              <label>{t.body}<textarea className="ainput mail" name="body" defaultValue={mail.body} /></label>
              {!s?.email && <p className="small" style={{ margin: 0 }}>{t.noEmail}</p>}
              {s?.email && !ready && <p className="small" style={{ margin: 0 }}>{t.mailOff}</p>}
              {s?.email && ready && (
                <>
                  <label className="chk"><input type="checkbox" name="confirm" value="yes" required />{t.confirm(s.email)}</label>
                  <button className="sbtn dark" style={{ justifySelf: "start" }}>{t.send} ✉</button>
                </>
              )}
            </form>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              {s?.email && <a className="sbtn" href={`mailto:${s.email}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`}>{t.openMail}</a>}
              <form action={markSent}><input type="hidden" name="id" value={c.id} /><button className="sbtn">{t.sentOther}</button></form>
            </div>
          </div>
        );
      })}

      <h2 style={{ marginTop: 28 }}>{t.missing}</h2>
      <p className="muted small" style={{ marginTop: -6 }}>{t.missingHint}</p>
      <div className="box pin-check">
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <form action={checkPinceel}><button className="sbtn dark">{sl ? "Preveri, kaj ima Pinceel na zalogi" : "Check what Pinceel has in stock"}</button></form>
          {pinInStock.length > 0 && <form action={addPinceelInStock}><button className="sbtn">+ {sl ? `Vseh ${pinInStock.length} na zalogi v košarico Pinceel` : `All ${pinInStock.length} in stock to the Pinceel cart`}</button></form>}
        </div>
        <p className="small muted" style={{ margin: "8px 0 0" }}>{pinAt
          ? (sl ? `Zadnje preverjanje: ${pinAt}. Na zalogi pri Pinceelu: ${pinInStock.length}. Naročamo samo, kar imajo na zalogi; drugo predolgo čakamo.`
                : `Last check: ${pinAt}. In stock at Pinceel: ${pinInStock.length}. We only order what they have in stock; anything else takes too long.`)
          : (sl ? "Pogleda na pinceel.be vsak naslov, ki ga nimamo, in pokaže, kaj imajo na zalogi. Traja nekaj sekund."
                : "Looks up every title we're out of on pinceel.be and shows what they have in stock. Takes a few seconds.")}</p>
      </div>
      <div className="box">
        {missing.length === 0 && openReqs.length === 0 && <p className="muted" style={{ margin: 0 }}>{a.empty}</p>}
        {openReqs.map(r => (
          <form action={addToCart} className="li" key={`r${r.id}`}>
            <input type="hidden" name="request_id" value={r.id} />
            <span className="grow"><span className="tag new">{a.customer}</span> {r.what} <span className="muted small">· {r.contact || "—"}</span></span>
            <SupplierSelect value={r.supplier_id} />
            <button className="sbtn">+ {t.add}</button>
          </form>
        ))}
        {missing.map(p => (
          <form action={addToCart} className="li" key={p.id}>
            <input type="hidden" name="product_id" value={p.id} />
            <span className="grow">{p.author ? `${p.author}: ` : ""}{p.title} <span className="muted small">· {adict(lang).inv.stock}: {p.stock}</span> <PinTag id={p.id} /></span>
            <SupplierSelect value={p.supplier_id} />
            <button className="sbtn">+ {t.add}</button>
          </form>
        ))}
        <form action={addToCart} className="li" style={{ borderBottom: 0 }}>
          <input className="ainput grow" name="title" placeholder={t.addAnyPh} aria-label={t.addAny} required />
          <SupplierSelect value={suppliers.find(s => /gardners/i.test(s.name))?.id ?? null} />
          <button className="sbtn">+ {t.add}</button>
        </form>
      </div>

      <div className="cols2" style={{ marginTop: 28 }}>
        <div>
          <h2>{t.onTheWay}</h2>
          <div className="box">
            {onWay.length === 0 && <p className="muted" style={{ margin: 0 }}>{a.none}</p>}
            {onWay.map(po => (
              <form action={receivePO} key={po.id} style={{ paddingBottom: 14, marginBottom: 14, borderBottom: "1px solid color-mix(in srgb, var(--ink) 14%, transparent)" }}>
                <input type="hidden" name="id" value={po.id} />
                <div><b>{supName(po.supplier_id)}</b> <span className="muted small">· {t.sentAt} {po.sent || po.created}</span></div>
                {po.lines.map((l, i) => (
                  <div className="li" key={i}>
                    <span className="grow small">{l.title} × {l.qty}</span>
                    <label className="small" style={{ display: "flex", gap: 6, alignItems: "center" }}>{t.got}
                      <input className="ainput" name={`r_${i}`} type="number" min="0" max="999" defaultValue={l.qty} style={{ width: 64, minHeight: 34, padding: "2px 8px" }} />
                    </label>
                  </div>
                ))}
                <div className="rcv-inv">
                  <label className="small">{lang === "sl" ? "Znesek računa (€)" : "Invoice total (€)"}
                    <input className="ainput" name="invoice" inputMode="decimal" placeholder="0,00" />
                  </label>
                  <label className="small chk"><input type="checkbox" name="consign" />{lang === "sl" ? "V komisiji (plačamo, ko prodamo)" : "On consignment (pay when sold)"}</label>
                  <span className="muted small">{lang === "sl" ? "Račun se sam vpiše med stroške." : "The invoice is added to expenses by itself."}</span>
                </div>
                <button className="sbtn dark" style={{ marginTop: 8 }}>{t.confirmRcv}</button>
              </form>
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
                  <span className={`tag ${r.status === "open" ? "new" : r.status === "arrived" ? "ready" : ""}`}>{RS[r.status] || r.status}</span>
                  <b>{r.what}</b>
                </div>
                <div className="muted small" style={{ margin: "4px 0 8px" }}>{r.contact || "—"} · {r.created} · {r.source === "web" ? t.web : t.shop}</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <form action={updateRequest} style={{ display: "flex", gap: 6 }}>
                    <input type="hidden" name="id" value={r.id} />
                    <SupplierSelect value={r.supplier_id} />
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
          {[...suppliers, { id: 0, name: "", email: "", phone: "", notes: "", lead_days: 14, discount_pct: 30 }].map(s => (
            <details className="box" key={s.id} open={s.id === 0 ? false : !s.email}>
              <summary style={{ cursor: "pointer", fontWeight: 700 }}>{s.id ? s.name : `+ ${a.addSup}`}{s.id && s.email ? ` · ${s.email}` : ""}</summary>
              <form action={saveSupplier} className="frm" style={{ marginTop: 12 }}>
                {s.id > 0 && <input type="hidden" name="id" value={s.id} />}
                <label>{a.name}<input className="ainput" name="name" defaultValue={s.name} required /></label>
                <div className="row">
                  <label>{a.email}<input className="ainput" name="email" type="email" defaultValue={s.email} /></label>
                  <label>{a.phone}<input className="ainput" name="phone" defaultValue={s.phone} /></label>
                  <label>{t.discount}<input className="ainput" name="discount_pct" type="number" min="0" max="90" defaultValue={s.discount_pct} /></label>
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
