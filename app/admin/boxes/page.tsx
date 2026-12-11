import { sql } from "@/lib/db";
import { euro } from "@/lib/format";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { arriveBox, deleteBox, payBox, reviewBox, uploadInvoice } from "../actions";
import { vatPct } from "@/lib/finance";
import { similarity, cleanInvoiceTitle } from "@/lib/match";
import { BoxEnrich } from "@/components/BoxEnrich";

export const dynamic = "force-dynamic";

type Line = { isbn: string; title: string; qty: number; sp_cents: number; disc_pct: number; net_cents: number; unit_cost: number; got?: number; product_id?: number; match_id?: number; match_how?: string };
type Box = { id: number; supplier: string; doc_no: string; inv: string | null; due: string | null; total_cents: number; transport_cents: number; lines: Line[]; status: string; arrived: string | null; paid: string | null; ai_note: string };
type P = { id: number; title: string; author: string; isbn: string; price_cents: number; price_tbc: boolean };
const STOP = new Set(["edition", "international", "omnibus", "complete", "volume", "collection", "deluxe", "with", "from", "the", "and"]);
const keyWords = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length >= 4 && !STOP.has(w)).slice(0, 2);

const T = {
  sl: {
    title: "Paketi", lead: "Naloži račun (PDF) dobavitelja. Ko paket pride, klikni »Prišel je« in stripi gredo na zalogo štacune (na spletu ostanejo skriti, dokler jih ne objaviš).",
    upload: "Naloži račun (PDF)", go: "Preberi račun", coming: "Na poti", arrived: "Prišlo", none: "Ni paketov na poti.",
    copies: "izvodov", cost: "stane", transport: "prevoz", retail: "prodajna vrednost", margin: "zaslužek, če prodamo vse",
    th: ["", "Naslov", "Kos", "Cena (račun)", "Nas stane / kos", "Naša cena"], here: "Prišel je ✓ (na zalogo)", hint: "Odkljukaj, kar manjka. Količino lahko popraviš.",
    del: "Izbriši (napačen račun)", due: "rok plačila", toPay: "Za plačati", paid: "Plačano", markPaid: "Označi kot plačano", undoPaid: "Ni plačano",
    err: { nofile: "Izberi PDF.", unread: "Računa ne znam prebrati. Če ni od Pinceela, mora biti v Vercelu nastavljen OPENAI_API_KEY.", dup: "Ta račun je že naložen." } as Record<string, string>,
    warnT: "Samodejno preverjanje",
    ai: "✨ Preveri z UI",
    aiAgain: "✨ Ponovno preveri",
    isNew: "nov naslov (skrit na spletu)",
    same: "isti kot",
    okNew: "Račun prebran. Preveri vrstice spodaj.", okArr: "Stripi so na zalogi. Novi naslovi se zdaj dopolnjujejo spodaj.", warn: "Pozor, preveri:", missing: "manjka",
    priceH: "Naša cena", keep: "ostane", tbcQ: "Cena ni potrjena. Katera velja?", ours: "naša", inv: "z računa", tbcOk: "potrjena ob prihodu", willBe: "nov naslov:",
    fill: { title: "Novi naslovi: iščem podatke", lead: "Enega za drugim: naslovnica, strani, opis, avtor. Pusti stran odprto (če jo zapreš, nadaljuje, ko se vrneš).", wait: "čaka", busy: "iščem…", filled: "dopolnjeno:", notFound: "ni v zanesljivih virih:", nothing: "nič ni manjkalo", failed: "ni uspelo, poskusi v »Na spletu«", done: "Končano. Kar ni bilo najdeno, dopolni ročno v »Na spletu«. Nič ni izmišljeno.", online: "Na spletu → Novi", f: { cover: "naslovnica", desc: "opis", pages: "strani", isbn: "ISBN", author: "avtor" } },
  },
  en: {
    title: "Boxes", lead: "Upload the supplier's invoice (PDF). When the box arrives, click “It's here” and the comics go into the shop's stock (hidden on the website until you publish them).",
    upload: "Upload invoice (PDF)", go: "Read invoice", coming: "On the way", arrived: "Arrived", none: "No boxes on the way.",
    copies: "copies", cost: "costs", transport: "transport", retail: "retail value", margin: "profit if all sell",
    th: ["", "Title", "Qty", "Price (invoice)", "Costs us / copy", "Our price"], here: "It's here ✓ (add to stock)", hint: "Untick anything missing. You can correct the quantity.",
    del: "Delete (wrong invoice)", due: "due", toPay: "To pay", paid: "Paid", markPaid: "Mark as paid", undoPaid: "Not paid",
    err: { nofile: "Choose a PDF.", unread: "I can't read this invoice. If it isn't from Pinceel, OPENAI_API_KEY must be set in Vercel.", dup: "This invoice is already uploaded." } as Record<string, string>,
    warnT: "Automatic check",
    ai: "✨ Review with AI",
    aiAgain: "✨ Review again",
    isNew: "new title (hidden on web)",
    same: "same as",
    okNew: "Invoice read. Check the lines below.", okArr: "The comics are in stock. The new titles are being filled in below.", warn: "Careful, check:", missing: "missing",
    priceH: "Our price", keep: "stays", tbcQ: "Price not confirmed. Which one?", ours: "ours", inv: "invoice", tbcOk: "confirmed on arrival", willBe: "new title:",
    fill: { title: "New titles: looking up their details", lead: "One by one: cover, pages, description, author. Keep this page open (if you close it, it carries on when you come back).", wait: "waiting", busy: "searching…", filled: "filled:", notFound: "not in any reliable source:", nothing: "nothing was missing", failed: "didn't work, try again in “Online stock”", done: "Done. Whatever wasn't found, fill in by hand in “Online stock”. Nothing is made up.", online: "Online stock → New", f: { cover: "cover", desc: "description", pages: "pages", isbn: "ISBN", author: "author" } },
  },
};

export default async function Boxes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const lang = await adminLang();
  const t = T[lang];
  const sp = await searchParams;
  const boxes = await sql<Box[]>`select id, supplier, doc_no, to_char(invoice_date,'DD. MM. YYYY') as inv, to_char(due_date,'DD. MM. YYYY') as due,
      total_cents, transport_cents, lines, status, ai_note, to_char(arrived_at at time zone 'Europe/Ljubljana','DD. MM.') as arrived, to_char(paid_at,'DD. MM.') as paid
    from boxes order by (status = 'coming') desc, created_at desc limit 30`;
  const e = (c: number) => euro(c, lang);
  const vat = await vatPct();
  // Our titles for every invoice line: same ISBN, or a likely title match for comics that have no ISBN yet.
  const isbns = [...new Set(boxes.filter(b => b.status === "coming").flatMap(b => b.lines.map(l => l.isbn)))];
  const byIsbn = new Map((isbns.length ? await sql<P[]>`select id, title, author, isbn, price_cents, price_tbc from products where isbn = any(${isbns})` : []).map(p => [p.isbn, p]));
  const comingLines = boxes.filter(b => b.status === "coming").flatMap(b => b.lines);
  const catalogue = comingLines.length ? await sql<P[]>`select id, title, author, isbn, price_cents, price_tbc from products where kind <> 'merch' order by title` : [];
  const byId = new Map(catalogue.map(p => [p.id, p]));
  /** The suggested match first, then other likely titles, so it's easy to pick the right one. */
  const options = (l: Line) => {
    const sims = catalogue.map(p => ({ p, s: similarity(l.title, p.title) })).filter(x => x.s >= 0.3 && x.p.id !== l.match_id).sort((a, b) => b.s - a.s).slice(0, 4).map(x => x.p);
    const m = l.match_id ? byId.get(l.match_id) : undefined;
    return m ? [m, ...sims] : sims;
  };
  const warningsFor = (b: Box) => {
    const out: string[] = [];
    const sum = b.lines.reduce((a, l) => a + l.net_cents, 0) + b.transport_cents;
    if (b.total_cents && Math.abs(sum - b.total_cents) > 2) out.push(lang === "sl" ? `Vsota vrstic + prevoz (${e(sum)}) ni enaka skupnemu znesku (${e(b.total_cents)}).` : `Lines + transport (${e(sum)}) don't add up to the total (${e(b.total_cents)}).`);
    const seen = new Map<string, Line>();
    for (const l of b.lines) {
      const prev = seen.get(l.isbn);
      if (prev && prev.sp_cents !== l.sp_cents) out.push(lang === "sl" ? `${l.title} je na računu dvakrat z različno ceno (${e(prev.sp_cents)} in ${e(l.sp_cents)}). Prodajali ga bomo po ${e(l.sp_cents)}.` : `${l.title} appears twice at different prices (${e(prev.sp_cents)} and ${e(l.sp_cents)}). We'll sell it at ${e(l.sp_cents)}.`);
      seen.set(l.isbn, l);
      const ours = byIsbn.get(l.isbn);
      if (ours && ours.price_tbc && ours.price_cents !== l.sp_cents) out.push(lang === "sl" ? `${l.title}: naša cena ${e(ours.price_cents)} ni potrjena, na računu ${e(l.sp_cents)} → izberi v vrstici.` : `${l.title}: our price ${e(ours.price_cents)} isn't confirmed, the invoice says ${e(l.sp_cents)} → choose in its row.`);
      if (l.disc_pct && b.supplier === "Pinceel" && l.disc_pct !== 35) out.push(lang === "sl" ? `${l.title}: rabat ${l.disc_pct} % namesto 35 %.` : `${l.title}: ${l.disc_pct} % discount instead of 35 %.`);
      const netPrice = l.sp_cents / (1 + vat / 100);
      if (netPrice && (netPrice - l.unit_cost) / netPrice < 0.25) out.push(lang === "sl" ? `${l.title}: nizka marža (${Math.round((netPrice - l.unit_cost) / netPrice * 100)} %).` : `${l.title}: low margin (${Math.round((netPrice - l.unit_cost) / netPrice * 100)} %).`);
    }
    const fresh = b.lines.filter(l => !l.match_id && !byIsbn.has(l.isbn)).length;
    if (fresh) out.push(lang === "sl" ? `${fresh} naslovov še nimamo: dodani bodo kot novi, na spletu skriti.` : `${fresh} titles are new to us: they'll be added hidden from the website.`);
    return out;
  };
  const coming = boxes.filter(b => b.status === "coming"), done = boxes.filter(b => b.status !== "coming");
  // New titles from a box that still need their details looked up (picked up again if the page was closed midway).
  const pending = await sql<{ id: number; title: string }[]>`select id, title from products where cover_search = 'pending' order by id`;
  const Summary = ({ b }: { b: Box }) => {
    const copies = b.lines.reduce((a, l) => a + l.qty, 0), retail = b.lines.reduce((a, l) => a + l.qty * l.sp_cents, 0);
    return <p className="small" style={{ margin: "4px 0 10px" }}>{copies} {t.copies} · {t.cost} <b>{e(b.total_cents)}</b> ({t.transport} {e(b.transport_cents)}) · {t.retail} {e(retail)} · {t.margin} <b>{e(retail - b.total_cents)}</b></p>;
  };
  // Inside the "It's here" form a nested <form> is ignored by the browser (its button would add the box to stock),
  // so there the button posts the same form to payBox instead.
  const Pay = ({ b, inForm }: { b: Box; inForm?: boolean }) => {
    const tag = b.paid ? <span className="tag">{t.paid} {b.paid}</span> : <span className="tag hot">{t.toPay}{b.due ? ` · ${t.due} ${b.due}` : ""}</span>;
    const ask = b.paid ? (lang === "sl" ? "Označim kot neplačano?" : "Mark as not paid?") : undefined;
    return inForm
      ? <span>{tag}{" "}<button className="sbtn" formAction={payBox} formNoValidate data-confirm={ask}>{b.paid ? t.undoPaid : t.markPaid}</button></span>
      : <form action={payBox} style={{ display: "inline" }}>
          <input type="hidden" name="id" value={b.id} />
          {tag}{" "}<button className="sbtn" data-confirm={ask}>{b.paid ? t.undoPaid : t.markPaid}</button>
        </form>;
  };
  return (
    <AdminShell active="boxes">
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      {sp.err && <p className="box" role="alert" style={{ borderColor: "var(--red)" }}>{t.err[sp.err] ?? sp.err}</p>}
      {sp.new && <p className="box" role="status">✓ {t.okNew}</p>}
      {sp.warn && <p className="box" role="alert">{t.warn} {sp.warn}</p>}
      {sp.arrived && <p className="box" role="status">✓ {t.okArr}</p>}

      <BoxEnrich key={pending.map(p => p.id).join(",")} items={pending} t={t.fill} />

      <form action={uploadInvoice} className="box upload">
        <label><b>{t.upload}</b><input type="file" name="pdf" accept="application/pdf" required /></label>
        <button className="btn">{t.go}</button>
      </form>

      <h2>{t.coming}</h2>
      {coming.length === 0 && <p className="box muted">{t.none}</p>}
      {coming.map(b => (
        <form action={arriveBox} className="box boxcard" key={b.id}>
          <input type="hidden" name="id" value={b.id} />
          <div className="boxhead"><b>{b.supplier} #{b.doc_no}</b> <span className="muted small">{b.inv}</span> <Pay b={b} inForm /></div>
          <Summary b={b} />
          {(() => { const w = warningsFor(b); return w.length > 0 && (
            <div className="warns"><b className="small">{t.warnT}</b><ul>{w.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
          ); })()}
          {b.ai_note && <div className="ainote"><b className="small">✨ UI</b><div style={{ whiteSpace: "pre-wrap" }}>{b.ai_note}</div></div>}
          <input type="hidden" name="warnings" value={warningsFor(b).join(" | ")} />
          <div className="tblwrap"><table className="tbl lines">
            <thead><tr>{t.th.map((h, i) => <th key={i} className={i > 1 ? "num" : ""}>{h}</th>)}</tr></thead>
            <tbody>{b.lines.map((l, i) => (
              <tr key={i}>
                <td><input type="checkbox" name={`ok_${i}`} defaultChecked aria-label={l.title} /></td>
                <td>{l.title}<br /><span className="muted small">{l.isbn}</span>
                  <select className={`ainput match ${l.match_id ? "" : "isnew"}`} name={`m_${i}`} defaultValue={l.match_id ?? 0} aria-label={`${t.same}: ${l.title}`}>
                    <option value={0}>＋ {t.isNew}</option>
                    {options(l).map(p => <option key={p.id} value={p.id}>{p.id === l.match_id ? (l.match_how === "ai" ? "✨ " : "✓ ") : ""}{t.same} «{p.title}»{p.author ? ` – ${p.author}` : ""} ({e(p.price_cents)})</option>)}
                  </select>
                </td>
                <td className="num"><input className="ainput qty" name={`q_${i}`} type="number" min="0" defaultValue={l.qty} aria-label={`${t.th[2]}: ${l.title}`} /></td>
                <td className="num">{e(l.sp_cents)}</td>
                <td className="num">{e(l.unit_cost)}</td>
                <td className="num small">{(() => {
                  const ours = (l.match_id ? byId.get(l.match_id) : undefined) ?? byIsbn.get(l.isbn);
                  if (!ours) return <span className="muted">{t.willBe} «{cleanInvoiceTitle(l.title).title}»</span>;
                  if (!ours.price_tbc) return <>{e(ours.price_cents)} <span className="muted">({t.keep})</span></>;
                  if (ours.price_cents === l.sp_cents) return <>{e(ours.price_cents)} <span className="muted">({t.tbcOk})</span></>;
                  // Our price was "to confirm" and the invoice says something else: the team decides (required before "It's here").
                  return <fieldset className="pricepick" style={{ border: 0, padding: 0, margin: 0, textAlign: "left" }}>
                    <legend className="small" style={{ color: "#8a5600" }}>{t.tbcQ}</legend>
                    <label style={{ display: "block" }}><input type="radio" name={`p_${i}`} value="ours" required /> {e(ours.price_cents)} ({t.ours})</label>
                    <label style={{ display: "block" }}><input type="radio" name={`p_${i}`} value="invoice" /> {e(l.sp_cents)} ({t.inv})</label>
                  </fieldset>;
                })()}</td>
              </tr>
            ))}</tbody>
          </table></div>
          <p className="muted small">{t.hint}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="btn">{t.here}</button>
            <button className="sbtn" formAction={reviewBox} formNoValidate>{b.ai_note ? t.aiAgain : t.ai}</button>
            <button className="sbtn" formAction={deleteBox} formNoValidate data-confirm={lang === "sl" ? "Izbrišem to škatlo (račun)?" : "Delete this box (invoice)?"}>{t.del}</button>
          </div>
        </form>
      ))}

      {done.length > 0 && <h2 style={{ marginTop: 28 }}>{t.arrived}</h2>}
      {done.map(b => (
        <div className="box boxcard" key={b.id}>
          <div className="boxhead"><b>{b.supplier} #{b.doc_no}</b> <span className="muted small">{t.arrived} {b.arrived}</span> <Pay b={b} /></div>
          <Summary b={b} />
          <details><summary className="small">{b.lines.length} …</summary>
            {b.lines.map((l, i) => <div className="li small" key={i}><span className="grow">{l.title}</span><span>{l.got ?? l.qty}/{l.qty}{(l.got ?? l.qty) < l.qty ? ` · ${t.missing}` : ""}</span></div>)}
          </details>
        </div>
      ))}
    </AdminShell>
  );
}
