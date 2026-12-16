"use client";
import { useState } from "react";

/**
 * Sell something that isn't in the system (Marc, 16 Dec): second-hand comics and the like.
 * What it was (one tap for "second-hand book"), the price it went for, then Cash or Card.
 */
export function OtherSale({ sl, action }: { sl: boolean; action: (f: FormData) => void }) {
  const [open, setOpen] = useState(false);
  const [what, setWhat] = useState("");
  const [hint, setHint] = useState(false);
  const QUICK = [sl ? "Rabljena knjiga" : "Second-hand book"];
  if (!open) return <button type="button" className="sbtn dark othersale-open" onClick={() => setOpen(true)}>+ {sl ? "Prodaj nekaj drugega" : "Sell something else"}</button>;
  return (
    <form action={action} className="othersale box">
      <b>{sl ? "Prodaj nekaj, česar ni v sistemu" : "Sell something that isn't in the system"}</b>
      <div className="osw">
        <label className="small" htmlFor="os-what">{sl ? "Kaj" : "What"}</label>
        <input id="os-what" className="ainput" name="note" required autoFocus autoComplete="off" value={what} placeholder={sl ? "npr. rabljena knjiga" : "e.g. second-hand book"}
          onChange={e => setWhat(e.target.value)} onFocus={() => setHint(true)} onBlur={() => setTimeout(() => setHint(false), 150)} />
        {hint && <div className="os-hints">{QUICK.filter(x => !what || x.toLowerCase().includes(what.toLowerCase())).map(x => (
          <button type="button" key={x} onMouseDown={e => e.preventDefault()} onClick={() => { setWhat(x); setHint(false); (document.getElementById("os-price") as HTMLInputElement | null)?.focus(); }}>☐ {x}</button>
        ))}</div>}
      </div>
      <div>
        <label className="small" htmlFor="os-price">{sl ? "Cena (€)" : "Price (€)"}</label>
        <input id="os-price" className="ainput price-in" name="amount" inputMode="decimal" required placeholder="0,00" />
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button className="sbtn dark" name="pay" value="cash">{sl ? "Gotovina" : "Cash"}</button>
        <button className="sbtn dark" name="pay" value="card">{sl ? "Kartica" : "Card"}</button>
        <button type="button" className="sbtn" onClick={() => { setOpen(false); setWhat(""); }} aria-label={sl ? "Prekliči" : "Cancel"}>×</button>
      </div>
    </form>
  );
}
