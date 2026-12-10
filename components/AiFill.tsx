"use client";
import { useEffect, useRef, useState } from "react";
import { aiFill, type AiFillResult } from "@/app/admin/actions";

/** Fills the empty fields of the product form (never overwrites what's typed).
 *  With auto, it runs by itself once a title and an author have been typed. */
export function AiFill({ lang, auto = false }: { lang: "sl" | "en"; auto?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLButtonElement>(null);
  const ran = useRef(false);
  const L = lang === "sl"
    ? { btn: "✨ Dopolni z AI", busy: "Iščem podatke…", need: "Najprej vpiši naslov ali ISBN.", none: "Ničesar nisem našel. Poskusi z ISBN.", done: (x: string) => `Dopolnjeno: ${x}. Preveri in shrani.`, zero: "Vse je že izpolnjeno.", fail: "Napaka pri iskanju, poskusi znova.", key: " Opisa ni, ker ključ za AI (OPENAI_API_KEY v Vercelu) ni veljaven." }
    : { btn: "✨ Fill in the rest with AI", busy: "Looking it up…", need: "Type a title or ISBN first.", none: "Couldn't find anything. Try with the ISBN.", done: (x: string) => `Filled in: ${x}. Check and save.`, zero: "Everything is already filled in.", fail: "The search failed, try again.", key: " No description: the AI key (OPENAI_API_KEY in Vercel) isn't valid." };
  const names: Record<string, [string, string]> = { title: ["naslov", "title"], author: ["avtor", "author"], isbn: ["ISBN", "ISBN"], pages: ["strani", "pages"], image_url: ["naslovnica", "cover"], description_sl: ["opis SL", "SL description"], description_en: ["opis EN", "EN description"] };

  async function run() {
    const form = ref.current?.form;
    if (!form || busy) return;
    const el = (n: string) => form.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement | null;
    const val = (n: string) => el(n)?.value.trim() || "";
    if (!val("title") && !val("isbn")) { setMsg(L.need); return; }
    ran.current = true;
    setBusy(true); setMsg("");
    let r: AiFillResult;
    try { r = await aiFill({ title: val("title"), author: val("author"), isbn: val("isbn"), lang: val("lang") || "en" }); }
    catch { setBusy(false); setMsg(L.fail); return; }
    setBusy(false);
    if (r.error) { setMsg(r.error === "title-or-isbn" ? L.need : L.none); return; }
    const filled: string[] = [];
    for (const [k, v] of Object.entries(r)) {
      if (k === "ai") continue;
      const f = el(k);
      if (!f || v == null || v === "" || v === 0 || f.value.trim()) continue;
      f.value = String(v);
      filled.push(names[k]?.[lang === "sl" ? 0 : 1] || k);
      f.style.background = "#fff6c2";
      f.addEventListener("input", () => { f.style.background = ""; }, { once: true });
    }
    setMsg((filled.length ? L.done(filled.join(", ")) : r.description_en || r.image_url ? L.zero : L.none) + (r.ai ? L.key : ""));
  }

  useEffect(() => {
    if (!auto) return;
    const form = ref.current?.form;
    if (!form) return;
    const onBlur = (e: FocusEvent) => {
      const t = e.target as HTMLInputElement;
      if (ran.current || !["title", "author", "isbn"].includes(t.name)) return;
      const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value.trim();
      if ((v("title") && v("author")) || (v("isbn") || "").replace(/\D/g, "").length >= 10) run();
    };
    form.addEventListener("focusout", onBlur);
    return () => form.removeEventListener("focusout", onBlur);
  });

  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <button ref={ref} type="button" className="sbtn dark" onClick={run} disabled={busy}>{busy ? L.busy : L.btn}</button>
      {msg && <span className="muted small" role="status">{msg}</span>}
    </div>
  );
}
