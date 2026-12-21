"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addPinceelResult, addPinceelToMissing, searchPinceel, type PinceelResult } from "@/app/admin/actions";

/**
 * Restock's search box, bottom right (Marc, 17 Dec 2026): find any comic at Pinceel and see if they have it in stock.
 * Then: into the cart, or into Missing, which the Restock check follows (and the Monday email reports when Pinceel has it back).
 */
export function PinceelSearch({ lang }: { lang: "sl" | "en" }) {
  const sl = lang === "sl";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<PinceelResult[] | null | undefined>(undefined);
  const [busy, start] = useTransition();
  const [done, setDone] = useState<Record<string, "cart" | "missing">>({});

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 2) return;
    start(async () => { setRes(await searchPinceel(q)); setDone({}); });
  };
  const act = (r: PinceelResult, what: "cart" | "missing") => start(async () => {
    if (what === "cart") await addPinceelResult(r); else await addPinceelToMissing(r);
    setDone(d => ({ ...d, [r.isbn]: what }));
    router.refresh();
  });
  const eur = (c: number) => `${(c / 100).toFixed(2).replace(".", ",")} €`;
  const stateTag = (s: string) => s === "stock" ? <span className="tag pin-ok">{sl ? "na zalogi" : "in stock"}</span>
    : <span className="tag pin-no">{sl ? "ni na zalogi" : "not in stock"}</span>;
  const label = sl ? "Išči pri Pinceelu" : "Search Pinceel";

  if (!open) return (
    <button className="psearch-fab" onClick={() => setOpen(true)} aria-label={label}><span aria-hidden>⌕</span> {label}</button>
  );
  return (
    <div className="psearch" role="dialog" aria-label={label}>
      <div className="psearch-head">
        <b style={{ padding: "6px 10px", fontSize: 14 }}>{label}</b>
        <button className="x" onClick={() => setOpen(false)} aria-label={sl ? "Zapri" : "Close"}>✕</button>
      </div>
      <form onSubmit={search} className="psearch-form">
        <input className="ainput" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={sl ? "Naslov, avtor ali ISBN" : "Title, author or ISBN"} />
        <button className="sbtn dark" disabled={busy}>{busy ? "…" : sl ? "Išči" : "Search"}</button>
      </form>
      <div className="psearch-body">
        {res === undefined && <p className="muted small">{sl
          ? "Poišči katerikoli strip na pinceel.be. Dodaš ga lahko v košarico ali med »Manjka«: tam ga preverjamo naprej, vsak ponedeljek tudi sami, in pošljemo e-pošto, ko ga ima Pinceel spet na zalogi."
          : "Look up any comic on pinceel.be. Add it to the cart, or to \"Missing\": it's checked from then on, every Monday by itself too, with an email when Pinceel has it back in stock."}</p>}
        {res === null && <p className="small" style={{ color: "var(--red)" }}>{sl ? "Pinceel se ne odziva. Poskusi znova." : "Pinceel isn't answering. Try again."}</p>}
        {res && res.length === 0 && <p className="muted small">{sl ? "Pinceel nima ničesar s tem imenom (samo knjige z ISBN)." : "Nothing at Pinceel by that name (books with an ISBN only)."}</p>}
        {res?.map(r => {
          const inCart = done[r.isbn] === "cart" || r.inCart;
          const listed = done[r.isbn] === "missing" || r.listed;
          return (
            <div className="psearch-li" key={r.isbn}>
              <div className="t">{r.title}</div>
              <div className="small muted">{r.author ? `${r.author} · ` : ""}ISBN {r.isbn} · {eur(r.price_cents)}</div>
              <div className="row">
                {stateTag(r.state)}
                {/^97(89[04]|82)/.test(r.isbn) && <span className="tag">{r.isbn.startsWith("9782") ? "FR" : "NL"}</span>}
                {r.ours !== null && <span className="tag">{sl ? `pri nas: ${r.ours}` : `ours: ${r.ours}`}</span>}
                <span className="grow" />
                {inCart ? <span className="small muted">✓ {sl ? "v košarici" : "in the cart"}</span>
                  : r.state === "stock" && <button className="sbtn" disabled={busy} onClick={() => act(r, "cart")}>+ {sl ? "V košarico" : "Add to cart"}</button>}
                {listed ? <span className="small muted">✓ {sl ? "že med »Naroči«" : "already in Restock"}</span>
                  : !inCart && !(r.ours !== null && r.ours >= 2) && <button className="sbtn" disabled={busy} onClick={() => act(r, "missing")}>+ {sl ? "Med »Manjka«" : "Add to Missing"}</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
