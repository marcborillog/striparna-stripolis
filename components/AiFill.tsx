"use client";
import { useState } from "react";
import { aiFill, type AiFillResult } from "@/app/admin/actions";

/** Fills the empty fields of the product form (never overwrites what's typed). */
export function AiFill({ lang }: { lang: "sl" | "en" }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const L = lang === "sl"
    ? { btn: "✨ Dopolni z AI", busy: "Iščem podatke…", need: "Najprej vpiši naslov ali ISBN.", none: "Ničesar nisem našel.", done: (n: number) => `Dopolnjenih polj: ${n}. Preveri in shrani.`, zero: "Vse je že izpolnjeno." }
    : { btn: "✨ Fill in the rest with AI", busy: "Looking it up…", need: "Type a title or ISBN first.", none: "Couldn't find anything.", done: (n: number) => `Filled ${n} fields. Check them and save.`, zero: "Everything is already filled in." };
  async function run(e: React.MouseEvent<HTMLButtonElement>) {
    const form = e.currentTarget.form;
    if (!form) return;
    const el = (n: string) => form.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement | null;
    const val = (n: string) => el(n)?.value.trim() || "";
    setBusy(true); setMsg("");
    const r = await aiFill({ title: val("title"), author: val("author"), isbn: val("isbn"), lang: val("lang") || "en" }).catch((): AiFillResult => ({ error: "not-found" }));
    setBusy(false);
    if ("error" in r && r.error) { setMsg(r.error === "title-or-isbn" ? L.need : L.none); return; }
    let n = 0;
    for (const [k, v] of Object.entries(r)) {
      const f = el(k);
      if (!f || v == null || v === "" || f.value.trim()) continue;
      f.value = String(v); n++;
      f.style.background = "#fff6c2";
      f.addEventListener("input", () => { f.style.background = ""; }, { once: true });
    }
    const found = r.description_en || r.image_url || r.pages || (r.isbn && r.isbn !== val("isbn")) || (r.author && r.author !== val("author"));
    setMsg(n ? L.done(n) : found ? L.zero : L.none);
  }
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <button type="button" className="sbtn dark" onClick={run} disabled={busy}>{busy ? L.busy : L.btn}</button>
      {msg && <span className="muted small" role="status">{msg}</span>}
    </div>
  );
}
