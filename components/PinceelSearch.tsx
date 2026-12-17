"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addPinceelResult, searchPinceel, unwatchPinceel, watchPinceel, type PinceelResult } from "@/app/admin/actions";

type W = { id: number; isbn: string; title: string; last_state: string; created: string };

/**
 * Restock's search box, bottom right (Marc, 17 Dec 2026): find any comic at Pinceel, see if they have it in stock;
 * in stock → into the cart, not in stock → on the reminder list (checked every Monday, with an email when it's back).
 */
export function PinceelSearch({ lang, watch }: { lang: "sl" | "en"; watch: W[] }) {
  const sl = lang === "sl";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"search" | "list">("search");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<PinceelResult[] | null | undefined>(undefined);
  const [busy, start] = useTransition();
  const [done, setDone] = useState<Record<string, "cart" | "watch">>({});

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 2) return;
    start(async () => { setRes(await searchPinceel(q)); setDone({}); });
  };
  const act = (r: PinceelResult, what: "cart" | "watch") => start(async () => {
    if (what === "cart") await addPinceelResult(r); else await watchPinceel({ ...r });
    setDone(d => ({ ...d, [r.isbn]: what }));
    router.refresh();
  });
  const eur = (c: number) => `${(c / 100).toFixed(2).replace(".", ",")} €`;
  const stateTag = (s: string) => s === "stock" ? <span className="tag pin-ok">{sl ? "na zalogi" : "in stock"}</span>
    : s === "nostock" ? <span className="tag pin-no">{sl ? "ni na zalogi" : "not in stock"}</span>
    : s ? <span className="tag">{sl ? "Pinceel ga nima" : "not at Pinceel"}</span> : <span className="tag">{sl ? "še ni preverjeno" : "not checked yet"}</span>;

  if (!open) return (
    <button className="psearch-fab" onClick={() => setOpen(true)} aria-label={sl ? "Išči pri Pinceelu" : "Search Pinceel"}>
      <span aria-hidden>⌕</span> {sl ? "Išči pri Pinceelu" : "Search Pinceel"}{watch.length > 0 && <span className="psearch-n">🔔 {watch.length}</span>}
    </button>
  );
  return (
    <div className="psearch" role="dialog" aria-label={sl ? "Išči pri Pinceelu" : "Search Pinceel"}>
      <div className="psearch-head">
        <button className={tab === "search" ? "on" : ""} onClick={() => setTab("search")}>{sl ? "Išči" : "Search"}</button>
        <button className={tab === "list" ? "on" : ""} onClick={() => setTab("list")}>🔔 {sl ? "Opomniki" : "Reminders"} ({watch.length})</button>
        <button className="x" onClick={() => setOpen(false)} aria-label={sl ? "Zapri" : "Close"}>✕</button>
      </div>
      {tab === "search" ? (
        <>
          <form onSubmit={search} className="psearch-form">
            <input className="ainput" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={sl ? "Naslov, avtor ali ISBN" : "Title, author or ISBN"} />
            <button className="sbtn dark" disabled={busy}>{busy ? "…" : sl ? "Išči" : "Search"}</button>
          </form>
          <div className="psearch-body">
            {res === undefined && <p className="muted small">{sl
              ? "Poišči katerikoli strip na pinceel.be. Če ga imajo na zalogi, ga dodaš v košarico; če ne, na seznam opomnikov: vsak ponedeljek preverimo in pošljemo e-pošto, ko je spet na zalogi."
              : "Look up any comic on pinceel.be. In stock: add it to the cart. Not in stock: put it on the reminder list; we check every Monday and email you when it's back."}</p>}
            {res === null && <p className="small" style={{ color: "var(--red)" }}>{sl ? "Pinceel se ne odziva. Poskusi znova." : "Pinceel isn't answering. Try again."}</p>}
            {res && res.length === 0 && <p className="muted small">{sl ? "Pinceel nima ničesar s tem imenom (samo knjige z ISBN)." : "Nothing at Pinceel by that name (books with an ISBN only)."}</p>}
            {res?.map(r => (
              <div className="psearch-li" key={r.isbn}>
                <div className="t">{r.title}</div>
                <div className="small muted">{r.author ? `${r.author} · ` : ""}ISBN {r.isbn} · {eur(r.price_cents)}</div>
                <div className="row">
                  {stateTag(r.state)}
                  {/^97(89[04]|82)/.test(r.isbn) && <span className="tag">{r.isbn.startsWith("9782") ? "FR" : "NL"}</span>}
                  {r.ours !== null && <span className="tag">{sl ? `pri nas: ${r.ours}` : `ours: ${r.ours}`}</span>}
                  <span className="grow" />
                  {done[r.isbn] === "cart" || r.inCart ? <span className="small muted">✓ {sl ? "v košarici" : "in the cart"}</span>
                    : done[r.isbn] === "watch" || r.watching ? <span className="small muted">🔔 {sl ? "na seznamu" : "on the list"}</span>
                    : r.state === "stock" ? <button className="sbtn" disabled={busy} onClick={() => act(r, "cart")}>+ {sl ? "V košarico" : "Add to cart"}</button>
                    : <button className="sbtn" disabled={busy} onClick={() => act(r, "watch")}>🔔 {sl ? "Opomni me" : "Remind me"}</button>}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="psearch-body">
          <p className="muted small" style={{ marginTop: 0 }}>{sl
            ? "Vsak ponedeljek zjutraj jih preverimo pri Pinceelu in pošljemo e-pošto, če je kaj spet na zalogi. Tudi razprodane (0 na polici)."
            : "Checked at Pinceel every Monday morning; you get an email when one is back in stock. Sold-out titles (0 on the shelf) too."}</p>
          {watch.length === 0 && <p className="muted small">{sl ? "Seznam je prazen." : "The list is empty."}</p>}
          {watch.map(w => (
            <div className="psearch-li" key={w.id}>
              <div className="t">{w.title}</div>
              <div className="row">
                {stateTag(w.last_state)}<span className="small muted">ISBN {w.isbn} · {w.created}</span>
                <span className="grow" />
                {w.last_state === "stock" && <button className="sbtn" disabled={busy} onClick={() => start(async () => { await addPinceelResult({ isbn: w.isbn, title: w.title, author: "" }); router.refresh(); })}>+ {sl ? "V košarico" : "Add to cart"}</button>}
                <button className="sbtn" disabled={busy} onClick={() => start(async () => { await unwatchPinceel(w.id); router.refresh(); })} aria-label={sl ? "Odstrani" : "Remove"}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
