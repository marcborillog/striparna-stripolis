"use client";
import { useState } from "react";

/** Cash or card, then: sold at the list price? Yes, or type what it actually went for. */
export function SellButtons({ id, q, price, disabled, sl, action }: { id: number; q: string; price: number; disabled: boolean; sl: boolean; action: (f: FormData) => void }) {
  const [pay, setPay] = useState<"" | "cash" | "card">("");
  const [other, setOther] = useState(false);
  const fmt = (c: number) => (c / 100).toFixed(2).replace(".", ",") + " €";
  if (!pay) return (
    <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
      <button type="button" className="sbtn dark" disabled={disabled} onClick={() => setPay("cash")}>{sl ? "Gotovina" : "Cash"}</button>
      <button type="button" className="sbtn" disabled={disabled} onClick={() => setPay("card")}>{sl ? "Kartica" : "Card"}</button>
    </div>
  );
  return (
    <form action={action} className="sellask">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="q" value={q} /><input type="hidden" name="pay" value={pay} />
      <span className="small">{pay === "cash" ? (sl ? "Gotovina" : "Cash") : (sl ? "Kartica" : "Card")} · {sl ? `Po ${fmt(price)}?` : `At ${fmt(price)}?`}</span>
      {!other ? (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button className="sbtn dark">{sl ? "Da ✓" : "Yes ✓"}</button>
          <button type="button" className="sbtn" onClick={() => setOther(true)}>{sl ? "Druga cena" : "Other price"}</button>
          <button type="button" className="sbtn" onClick={() => setPay("")} aria-label={sl ? "Prekliči" : "Cancel"}>×</button>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input className="ainput price-in" name="price" inputMode="decimal" autoFocus required placeholder="0,00" aria-label={sl ? "Prodajna cena €" : "Price sold €"} />
          <button className="sbtn dark">OK</button>
          <button type="button" className="sbtn" onClick={() => { setOther(false); setPay(""); }} aria-label={sl ? "Prekliči" : "Cancel"}>×</button>
        </div>
      )}
    </form>
  );
}
