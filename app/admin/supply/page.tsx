import Link from "next/link";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import type { Product, Supplier } from "@/lib/types";

import { AdminShell, adminLang } from "@/components/AdminShell";
import { mailFrom, mailReady } from "@/lib/mail";
import { mailLang, orderMail, type Line } from "@/lib/order-mail";
import { addPinceelInStock, addToCart, checkPinceel, markSent, receivePO, saveSupplier, sendOrder, updateCart, switchToPinceelEdition, unwatchPinceel, watchProduct } from "../actions";
import { PinceelSearch } from "@/components/PinceelSearch";

export const dynamic = "force-dynamic";
// The Pinceel stock check looks up every missing title on pinceel.be: give it time.
export const maxDuration = 60;

const T = {
  sl: {
    lead: "Naročanje pri Pinceelu. Preveri, kaj imajo na zalogi, dodaj v košarico, pošlji naročilo. Ko paket pride, potrdiš prejem in zaloga se posodobi sama.",
    missing: "Manjka", missingHint: "Pošlo ali pod minimumom (tuji stripi z ISBN, ki jih ima lahko Pinceel).", add: "V košarico", addAny: "Dodaj katerikoli naslov", addAnyPh: "Avtor: naslov (ali ISBN)",
    carts: "Košarica Pinceel", noCarts: "Košarica je prazna. Dodaj naslove iz seznama »Manjka«.", qty: "Kol.", remove: "Odstrani", saveQty: "Shrani količine",
    to: "Za", subject: "Zadeva", body: "Sporočilo", confirm: (e: string) => `Da, pošlji to naročilo na ${e}`, send: "Pošlji naročilo",
    noEmail: "Pinceel še nima e-pošte. Vpiši jo spodaj.", mailOff: "Pošiljanje iz štacune še ni nastavljeno (Zoho). Odpri v svoji e-pošti in nato označi kot poslano.",
    openMail: "Odpri v e-pošti", sentOther: "Poslal sem drugače, označi kot naročeno", from: "Pošlje",
    onTheWay: "Na poti", got: "Prišlo", confirmRcv: "Potrdi prejem in dodaj na polico", sentAt: "poslano",
    errConfirm: "Za pošiljanje obkljukaj potrditev.", errSend: "E-pošte ni bilo mogoče poslati. Nič ni bilo označeno kot naročeno.", errNoEmail: "Dobavitelj nima e-pošte.",
    okSent: "Naročilo je poslano. Je med »Na poti«.", discount: "Rabat %", web: "splet", shop: "štacuna",
  },
  en: {
    lead: "Ordering from Pinceel. Check what they have in stock, add it to the cart, send the order. When the parcel arrives, confirm it and the stock updates itself.",
    missing: "Missing", missingHint: "Sold out or below minimum (foreign comics with an ISBN that Pinceel can have).", add: "Add to cart", addAny: "Add any title", addAnyPh: "Author: title (or ISBN)",
    carts: "Pinceel cart", noCarts: "The cart is empty. Add titles from the Missing list.", qty: "Qty", remove: "Remove", saveQty: "Save quantities",
    to: "To", subject: "Subject", body: "Message", confirm: (e: string) => `Yes, send this order to ${e}`, send: "Send order",
    noEmail: "Pinceel has no email yet. Add it below.", mailOff: "Sending from the shop isn't set up yet (Zoho). Open it in your email app, then mark it as sent.",
    openMail: "Open in email app", sentOther: "I sent it another way, mark as ordered", from: "From",
    onTheWay: "On the way", got: "Arrived", confirmRcv: "Confirm delivery and add to shelf", sentAt: "sent",
    errConfirm: "Tick the confirmation box to send.", errSend: "The email couldn't be sent. Nothing was marked as ordered.", errNoEmail: "This supplier has no email.",
    okSent: "Order sent. It's now under On the way.", discount: "Discount %", web: "web", shop: "shop",
  },
};

type PO = { id: number; supplier_id: number | null; status: string; created: string; sent: string | null; lines: Line[] };

/* Restock, under Stock (Marc, 16 Dec 2026): only Pinceel. Other publishers and suppliers are not shown here. */
export default async function Supply({ searchParams }: { searchParams: Promise<{ err?: string; sent?: string }> }) {
  const sp = await searchParams;
  const lang = await adminLang();
  const a = adict(lang).sup;
  const t = T[lang];
  const sl = lang === "sl";
  const [pinSup] = await sql<Supplier[]>`select * from suppliers where name ilike 'pinceel%' order by id limit 1`;
  const pid = pinSup?.id ?? -1;
  const [low, pos, [pinRow], coming, watch] = await Promise.all([
    // The same titles the Pinceel check looks up: foreign comics with an ISBN, not Slovenian publishers or our own editions.
    sql<Product[]>`select p.* from products p left join suppliers s on s.id = p.supplier_id
      where (p.stock < p.min_stock or (p.stock = 1 and p.min_stock >= 1)) and p.on_order = 0 and p.isbn ~ '^[0-9]{13}$'
        and coalesce(s.name, '') !~* 'sloven|stripolis' and coalesce(p.house, false) = false
        -- Already in a box on its way (Admin → Boxes, "coming"): not missing, don't suggest it again (Marc, 16 Dec 2026).
        and not exists (select 1 from boxes b, jsonb_array_elements(b.lines) l where b.status = 'coming' and l->>'isbn' = p.isbn)
      order by p.author, p.title`,
    sql<PO[]>`select id, supplier_id, status, to_char(created_at,'DD. MM. YYYY') as created, to_char(sent_at,'DD. MM. YYYY') as sent, lines
      from purchase_orders where status in ('draft','ordered') and supplier_id = ${pid} order by id desc`,
    sql<{ value: { at: string; items: Record<string, { state: string; price_cents: number | null; isbn?: string; title?: string; via?: string; other?: string }> } }[]>`select value from settings where key = 'pinceel_check'`,
    // Sold-out titles that are in a box on its way: shown apart, so nobody orders them twice.
    sql<{ id: number; title: string; box: number; doc_no: string }[]>`select distinct on (p.id) p.id, (case when p.author <> '' then p.author || ': ' else '' end) || p.title as title, b.id as box, b.doc_no
      from products p join boxes b on b.status = 'coming' join lateral jsonb_array_elements(b.lines) l on l->>'isbn' = p.isbn
      where (p.stock < p.min_stock or p.stock <= 1) and p.isbn ~ '^[0-9]{13}$' order by p.id, b.id`,
    // Reminder list: told by email when Pinceel has these in stock again (Marc, 17 Dec 2026).
    sql<{ id: number; isbn: string; title: string; product_id: number | null; last_state: string; created: string }[]>`
      select id, isbn, title, product_id, last_state, to_char(created_at,'DD. MM.') as created from pinceel_watch order by id desc`,
  ]);
  const pin = pinRow?.value;
  const comingIds = new Set(coming.map(c => c.id));
  const pinOf = (id: number) => pin?.items?.[String(id)];
  const carts = pos.filter(p => p.status === "draft");
  const onWay = pos.filter(p => p.status === "ordered");
  const inCart = new Set(carts.flatMap(c => c.lines.map(l => l.product_id ?? 0)));
  const rank = (id: number) => ({ stock: 0, nostock: 1, absent: 2, error: 2 } as Record<string, number>)[pinOf(id)?.state || ""] ?? 3;
  const notInCart = low.filter(p => !inCart.has(p.id)).sort((x, y) => rank(x.id) - rank(y.id));
  const missing = notInCart.filter(p => p.stock < p.min_stock);
  // The last copy on the shelf (Marc, 16 Dec 2026): suggested only when Pinceel has it in stock; the rest folded away.
  const lastOnes = notInCart.filter(p => p.stock >= p.min_stock);
  const lastIn = lastOnes.filter(p => pinOf(p.id)?.state === "stock");
  const lastOther = lastOnes.filter(p => pinOf(p.id)?.state !== "stock");
  const pinInStock = missing.filter(p => pinOf(p.id)?.state === "stock");
  const pinAt = pin?.at ? new Date(pin.at).toLocaleString(sl ? "sl-SI" : "en-GB", { timeZone: "Europe/Ljubljana", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  const PinTag = ({ id }: { id: number }) => {
    const h = pinOf(id);
    if (!h) return null;
    const price = h.price_cents ? ` · ${(h.price_cents / 100).toFixed(2).replace(".", ",")} €` : "";
    // Found as another edition (another ISBN): say which, so it's clear what gets ordered.
    const as = h.via === "title" && h.title ? <span className="small muted"> {sl ? "kot" : "as"} «{h.title}» · ISBN {h.isbn}</span> : null;
    const wrong = h.other ? <span className="small muted"> · {sl ? "naš ISBN je pri Pinceelu druga knjiga" : "our ISBN is another book at Pinceel"}: «{h.other}»</span> : null;
    if (h.state === "stock") return <><span className="tag pin-ok">{sl ? "na zalogi" : "in stock"}{price}</span>{as}{wrong}</>;
    if (h.state === "nostock") return <><span className="tag pin-no">{sl ? "ni na zalogi" : "not in stock"}</span>{as}{wrong}</>;
    if (h.state === "absent") return <><span className="tag">{sl ? "Pinceel ga nima" : "not at Pinceel"}</span>{wrong}</>;
    return <span className="tag">?</span>;
  };
  // 🔔 on a missing / last-copy row that Pinceel has but not in stock: remind us when it's back (Marc, 17 Dec 2026).
  const Bell = ({ id }: { id: number }) => {
    const w = watch.find(x => x.product_id === id);
    if (w) return <button className="sbtn" formAction={unwatchPinceel.bind(null, w.id)} title={sl ? "Odstrani opomnik" : "Remove the reminder"}>🔔 ✓</button>;
    if (pinOf(id)?.state !== "nostock") return null;
    return <button className="sbtn" formAction={watchProduct.bind(null, id)} title={sl ? "Pošlji e-pošto, ko bo na zalogi" : "Email us when it's in stock"}>🔔 {sl ? "Opomni" : "Remind"}</button>;
  };
  const ready = mailReady();
  const err = sp.err === "confirm" ? t.errConfirm : sp.err === "send" ? t.errSend : sp.err === "noemail" ? t.errNoEmail : "";
  const email = pinSup?.email || "";

  return (
    <AdminShell active="inventory">
      {/* Under Stock, next to "Sold out" (Marc, 16 Dec 2026). */}
      <p><Link className="sbtn" href="/admin/inventory?show=low">← {sl ? "Zaloga" : "Stock"}</Link></p>
      <h1>{sl ? "Naroči pri Pinceelu" : "Restock from Pinceel"}</h1>
      <p className="lead">{t.lead}</p>
      {err && <p className="box" role="alert" style={{ borderColor: "var(--red, #b3261e)" }}>{err}</p>}
      {sp.sent && <p className="box" role="status">{t.okSent}</p>}

      <h2>{t.carts}</h2>
      {carts.length === 0 && <p className="box muted">{t.noCarts}</p>}
      {carts.map(c => {
        const mail = orderMail(c.lines, mailLang(pinSup?.name));
        // The message below is rebuilt from the cart: a new key on every change makes the boxes show the new text after "Save quantities".
        const ver = c.lines.map(l => `${l.product_id ?? l.title}x${l.qty}`).join("|");
        return (
          <div className="box" key={c.id} id={`po${c.id}`}>
            <form action={updateCart}>
              <input type="hidden" name="id" value={c.id} />
              {c.lines.map((l, i) => (
                <div className="li" key={`${ver}-${i}`}>
                  <span className="grow">{l.title}{l.isbn && <span className="muted small"> · ISBN {l.isbn}</span>}
                    {comingIds.has(l.product_id ?? 0) && <> <span className="tag long pin-no">{sl ? "že prihaja v škatli: odstrani?" : "already coming in a box: remove?"}</span></>}
                    {(() => { // Added before the last check found it under another ISBN at Pinceel: say so, with what Pinceel really has.
                      const h = l.product_id ? pinOf(l.product_id) : undefined;
                      if (!h || h.via !== "title" || !h.isbn || l.isbn === h.isbn) return null;
                      const st = h.state === "stock" ? (sl ? "na zalogi" : "in stock") : (sl ? "ni na zalogi" : "not in stock");
                      return <>
                        <br /><span className={`tag long ${h.state === "stock" ? "pin-ok" : "pin-no"}`}>
                          {h.other ? (sl ? `Ta ISBN je pri Pinceelu druga knjiga («${h.other}»). Prava: ` : `This ISBN is another book at Pinceel («${h.other}»). The right one: `)
                                   : (sl ? "Pinceel ima to pod drugim ISBN: " : "Pinceel has this under another ISBN: ")}
                          «{h.title}» · {h.isbn} · {st}</span>{" "}
                        <button className="sbtn" formAction={switchToPinceelEdition.bind(null, c.id, i)} style={{ minHeight: 28, padding: "2px 10px", fontSize: 13 }}>{sl ? "Naroči to izdajo" : "Order this edition"}</button>
                      </>;
                    })()}</span>
                  <input className="ainput" name={`q_${i}`} type="number" min="0" max="99" defaultValue={l.qty} aria-label={t.qty} style={{ width: 70, minHeight: 36, padding: "4px 8px" }} />
                  <button className="sbtn" name="remove" value={i} aria-label={`${t.remove}: ${l.title}`}>✕</button>
                </div>
              ))}
              <button className="sbtn" style={{ marginTop: 10 }}>{t.saveQty}</button>
            </form>

            <form action={sendOrder} className="frm" style={{ marginTop: 16 }} key={ver}>
              <input type="hidden" name="id" value={c.id} />
              <div className="small muted">{t.from}: {ready ? mailFrom() : "—"} · {t.to}: {email || "—"}</div>
              <label>{t.subject}<input className="ainput" name="subject" defaultValue={mail.subject} /></label>
              <label>{t.body}<textarea className="ainput mail" name="body" defaultValue={mail.body} /></label>
              {!email && <p className="small" style={{ margin: 0 }}>{t.noEmail}</p>}
              {email && !ready && <p className="small" style={{ margin: 0 }}>{t.mailOff}</p>}
              {email && ready && (
                <>
                  <label className="chk"><input type="checkbox" name="confirm" value="yes" required />{t.confirm(email)}</label>
                  <button className="sbtn dark" style={{ justifySelf: "start" }}>{t.send} ✉</button>
                </>
              )}
            </form>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              {email && <a className="sbtn" href={`mailto:${email}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`}>{t.openMail}</a>}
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
          {pinInStock.length > 0 && <form action={addPinceelInStock}><button className="sbtn">+ {sl ? `Vseh ${pinInStock.length} na zalogi v košarico` : `All ${pinInStock.length} in stock to the cart`}</button></form>}
        </div>
        <p className="small muted" style={{ margin: "8px 0 0" }}>{pinAt
          ? (sl ? `Zadnje preverjanje: ${pinAt}. Na zalogi pri Pinceelu: ${pinInStock.length}. Naročamo samo, kar imajo na zalogi; drugo predolgo čakamo.`
                : `Last check: ${pinAt}. In stock at Pinceel: ${pinInStock.length}. We only order what they have in stock; anything else takes too long.`)
          : (sl ? "Pogleda na pinceel.be vsak naslov, ki ga nimamo ali nam je ostal le en izvod, in pokaže, kaj imajo na zalogi. Traja do pol minute."
                : "Looks up on pinceel.be every title we're out of or down to the last copy, and shows what they have in stock. Takes up to half a minute.")}</p>
      </div>
      <div className="box">
        {missing.length === 0 && <p className="muted" style={{ margin: 0 }}>{a.empty}</p>}
        {missing.map(p => (
          <form action={addToCart} className="li" key={p.id}>
            <input type="hidden" name="product_id" value={p.id} />
            <input type="hidden" name="supplier_id" value={pid} />
            <span className="grow">{p.author ? `${p.author}: ` : ""}{p.title} <span className="muted small">· {adict(lang).inv.stock}: {p.stock}</span> <PinTag id={p.id} /></span>
            <Bell id={p.id} />
            <button className="sbtn">+ {t.add}</button>
          </form>
        ))}
        <form action={addToCart} className="li" style={{ borderBottom: 0 }}>
          <input type="hidden" name="supplier_id" value={pid} />
          <input className="ainput grow" name="title" placeholder={t.addAnyPh} aria-label={t.addAny} required />
          <button className="sbtn">+ {t.add}</button>
        </form>
      </div>

      <h2 style={{ marginTop: 28 }}>{sl ? "Zadnji izvod" : "Last copy"}</h2>
      <p className="muted small" style={{ marginTop: -6 }}>{sl
        ? "Na polici je le še en izvod. Predlagamo tiste, ki jih ima Pinceel na zalogi."
        : "Only one copy left on the shelf. Suggested: the ones Pinceel has in stock."}</p>
      <div className="box">
        {!pinAt && <p className="muted small" style={{ margin: 0 }}>{sl ? "Najprej klikni »Preveri, kaj ima Pinceel na zalogi«." : "Click \"Check what Pinceel has in stock\" first."}</p>}
        {pinAt && lastIn.length === 0 && <p className="muted small" style={{ margin: 0 }}>{sl ? "Nobenega od njih Pinceel nima na zalogi." : "Pinceel has none of them in stock."}</p>}
        {lastIn.map(p => (
          <form action={addToCart} className="li" key={p.id}>
            <input type="hidden" name="product_id" value={p.id} />
            <input type="hidden" name="supplier_id" value={pid} />
            <span className="grow">{p.author ? `${p.author}: ` : ""}{p.title} <span className="muted small">· {adict(lang).inv.stock}: {p.stock}</span> <PinTag id={p.id} /></span>
            <Bell id={p.id} />
            <button className="sbtn">+ {t.add}</button>
          </form>
        ))}
        {lastOther.length > 0 && (
          <details style={{ marginTop: lastIn.length ? 10 : 8 }}>
            <summary className="small muted" style={{ cursor: "pointer" }}>{sl ? `Ostali z enim izvodom (${lastOther.length})` : `Other last copies (${lastOther.length})`}</summary>
            {lastOther.map(p => (
              <form action={addToCart} className="li" key={p.id}>
                <input type="hidden" name="product_id" value={p.id} />
                <input type="hidden" name="supplier_id" value={pid} />
                <span className="grow small">{p.author ? `${p.author}: ` : ""}{p.title} <PinTag id={p.id} /></span>
                <Bell id={p.id} />
                <button className="sbtn">+ {t.add}</button>
              </form>
            ))}
          </details>
        )}
      </div>

      {coming.length > 0 && (
        <details className="box">
          <summary style={{ cursor: "pointer" }}><b>{sl ? `Že na poti v škatli (${coming.length})` : `Already on the way in a box (${coming.length})`}</b>
            <span className="muted small"> · {sl ? "pridejo; zato jih ne predlagamo" : "coming; so they're not suggested"}</span></summary>
          <div style={{ marginTop: 8 }}>
            {coming.map((c, i) => <div className="li small" key={i}><span className="grow">{c.title}</span><Link className="muted" href="/admin/boxes">{sl ? "Škatla" : "Box"} {c.doc_no || `#${c.box}`}</Link></div>)}
          </div>
        </details>
      )}

      <h2 style={{ marginTop: 28 }}>{t.onTheWay}</h2>
      <div className="box">
        {onWay.length === 0 && <p className="muted" style={{ margin: 0 }}>{a.none}</p>}
        {onWay.map(po => (
          <form action={receivePO} key={po.id} style={{ paddingBottom: 14, marginBottom: 14, borderBottom: "1px solid color-mix(in srgb, var(--ink) 14%, transparent)" }}>
            <input type="hidden" name="id" value={po.id} />
            <div><b>Pinceel</b> <span className="muted small">· {t.sentAt} {po.sent || po.created}</span></div>
            {po.lines.map((l, i) => (
              <div className="li" key={i}>
                <span className="grow small">{l.title} × {l.qty}</span>
                <label className="small" style={{ display: "flex", gap: 6, alignItems: "center" }}>{t.got}
                  <input className="ainput" name={`r_${i}`} type="number" min="0" max="999" defaultValue={l.qty} style={{ width: 64, minHeight: 34, padding: "2px 8px" }} />
                </label>
              </div>
            ))}
            <div className="rcv-inv">
              <label className="small">{sl ? "Znesek računa (€)" : "Invoice total (€)"}
                <input className="ainput" name="invoice" inputMode="decimal" placeholder="0,00" />
              </label>
              <label className="small chk"><input type="checkbox" name="consign" />{sl ? "V komisiji (plačamo, ko prodamo)" : "On consignment (pay when sold)"}</label>
              <span className="muted small">{sl ? "Račun se sam vpiše med stroške." : "The invoice is added to expenses by itself."}</span>
            </div>
            <button className="sbtn dark" style={{ marginTop: 8 }}>{t.confirmRcv}</button>
          </form>
        ))}
      </div>

      {pinSup && (
        <details className="box" style={{ marginTop: 28 }} open={!email}>
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>{sl ? "Podatki o Pinceelu" : "Pinceel details"}{email ? ` · ${email}` : ""}</summary>
          <form action={saveSupplier} className="frm" style={{ marginTop: 12 }}>
            <input type="hidden" name="id" value={pinSup.id} />
            <input type="hidden" name="name" value={pinSup.name} />
            <div className="row">
              <label>{a.email}<input className="ainput" name="email" type="email" defaultValue={pinSup.email} /></label>
              <label>{a.phone}<input className="ainput" name="phone" defaultValue={pinSup.phone} /></label>
              <label>{t.discount}<input className="ainput" name="discount_pct" type="number" min="0" max="90" defaultValue={pinSup.discount_pct} /></label>
            </div>
            <label>{a.notes}<textarea className="ainput" name="notes" defaultValue={pinSup.notes} /></label>
            <button className="sbtn dark" style={{ justifySelf: "start" }}>{a.save}</button>
          </form>
        </details>
      )}
      <PinceelSearch lang={lang} watch={watch} />
    </AdminShell>
  );
}
