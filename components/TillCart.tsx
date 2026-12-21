"use client";
import { useEffect, useState } from "react";

/**
 * Till basket (Marc, 21 Dec 2026): "Add to cart" on each comic, the basket in a pop-up at the bottom right,
 * and Cash or Card there for the whole sale. Kept in the browser (localStorage) so searching for the next
 * comic doesn't empty it; emptied once the sale is saved.
 */
type Line = { id: number; title: string; price: number; list: number; qty: number; max: number };
const KEY = "till-cart";
const EVT = "till-cart";
const read = (): Line[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const write = (l: Line[]) => { localStorage.setItem(KEY, JSON.stringify(l)); window.dispatchEvent(new Event(EVT)); };
const fmt = (c: number) => (c / 100).toFixed(2).replace(".", ",") + " €";

function useCart() {
  const [lines, setLines] = useState<Line[]>([]);
  useEffect(() => {
    const sync = () => setLines(read());
    sync();
    window.addEventListener(EVT, sync); window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return lines;
}

export function AddToCart({ id, title, price, stock, sl }: { id: number; title: string; price: number; stock: number; sl: boolean }) {
  const lines = useCart();
  const inCart = lines.find(l => l.id === id)?.qty ?? 0;
  const full = inCart >= stock;
  const add = () => {
    const l = read(); const i = l.findIndex(x => x.id === id);
    if (i >= 0) l[i] = { ...l[i], qty: Math.min(l[i].max, l[i].qty + 1) };
    else l.push({ id, title, price, list: price, qty: 1, max: stock });
    write(l);
  };
  return (
    <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap", alignItems: "center" }}>
      <button type="button" className="sbtn dark" disabled={stock <= 0 || full} onClick={add}>
        {inCart ? (sl ? "+ Še eden" : "+ One more") : (sl ? "+ V košarico" : "+ Add to cart")}
      </button>
      {inCart > 0 && <span className="small">✓ {sl ? "v košarici" : "in cart"}: {inCart}</span>}
    </div>
  );
}

export function TillCart({ sl, action, done }: { sl: boolean; action: (f: FormData) => void; done?: string }) {
  const lines = useCart();
  const [edit, setEdit] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [small, setSmall] = useState(false); // folded: only the total and Cash / Card (handy on a phone)
  // The sale went through (the page came back with ?cart=<order>): empty the basket.
  useEffect(() => { if (done) write([]); }, [done]);
  if (!lines.length) return null;
  const set = (id: number, f: (l: Line) => Line | null) => write(read().map(l => (l.id === id ? f(l) : l)).filter(Boolean) as Line[]);
  const total = lines.reduce((t, l) => t + l.price * l.qty, 0);
  const count = lines.reduce((t, l) => t + l.qty, 0);
  return (
    <form action={action} className="tcart" onSubmit={() => setBusy(true)}>
      <input type="hidden" name="lines" value={JSON.stringify(lines.map(l => ({ id: l.id, qty: l.qty, price: l.price })))} />
      <div className="tcart-head">
        <button type="button" className="tcart-fold" onClick={() => setSmall(v => !v)} aria-expanded={!small}>
          <b>{sl ? "Košarica" : "Cart"} · {count}</b> <span aria-hidden>{small ? "▴" : "▾"}</span>
        </button>
        <button type="button" className="tcart-x" onClick={() => write([])} title={sl ? "Izprazni" : "Empty the cart"}>{sl ? "Izprazni" : "Empty"}</button>
      </div>
      {!small && <>
      <ul className="tcart-list">
        {lines.map(l => (
          <li key={l.id}>
            <span className="tcart-t">{l.title}</span>
            <span className="tcart-q">
              <button type="button" onClick={() => set(l.id, x => (x.qty > 1 ? { ...x, qty: x.qty - 1 } : null))} aria-label={sl ? "Eden manj" : "One less"}>−</button>
              <span>{l.qty}</span>
              <button type="button" disabled={l.qty >= l.max} onClick={() => set(l.id, x => ({ ...x, qty: Math.min(x.max, x.qty + 1) }))} aria-label={sl ? "Še eden" : "One more"}>+</button>
            </span>
            {edit === l.id ? (
              <input className="ainput tcart-p" autoFocus inputMode="decimal" defaultValue={(l.price / 100).toFixed(2).replace(".", ",")} aria-label={sl ? "Prodajna cena €" : "Price sold €"}
                onBlur={e => { const c = Math.round(Number(e.target.value.replace(",", ".").replace(/[^\d.]/g, "")) * 100); if (c > 0) set(l.id, x => ({ ...x, price: c })); setEdit(null); }}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLInputElement).blur(); } }} />
            ) : (
              <button type="button" className={`tcart-price ${l.price !== l.list ? "off" : ""}`} onClick={() => setEdit(l.id)} title={sl ? "Druga cena" : "Other price"}>
                {fmt(l.price * l.qty)}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="small muted tcart-hint">{sl ? "Klikni ceno, če je bila drugačna (popust)." : "Tap a price if it went for less (discount)."}</p>
      </>}
      <div className="tcart-foot">
        <span>{sl ? "Skupaj" : "Total"} <b>{fmt(total)}</b></span>
        <div style={{ display: "flex", gap: 6 }}>
          <button className="sbtn dark" name="pay" value="cash" disabled={busy}>{sl ? "Gotovina" : "Cash"}</button>
          <button className="sbtn dark" name="pay" value="card" disabled={busy}>{sl ? "Kartica" : "Card"}</button>
        </div>
      </div>
    </form>
  );
}
