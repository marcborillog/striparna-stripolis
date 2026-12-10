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
  const [ready, setReady] = useState(false);
  // Enough to search with: the comic's name, an author (even one name) and the edition's language.
  const enough = (form: HTMLFormElement) => {
    const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value.trim() || "";
    return !!(v("title") && v("author") && v("lang") && v("lang") !== "-");
  };
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const check = () => setReady(enough(form));
    check();
    form.addEventListener("input", check); form.addEventListener("change", check);
    return () => { form.removeEventListener("input", check); form.removeEventListener("change", check); };
  }, []);
  const L = lang === "sl"
    ? { btn: "✨ Dopolni z AI", busy: "Iščem podatke…", need: "Najprej vpiši naslov ali ISBN.", none: "Ničesar nisem našel. Poskusi z ISBN.", done: (x: string) => `Dopolnjeno: ${x}. Preveri in shrani.`, zero: "Vse je že izpolnjeno.", fail: "Napaka pri iskanju, poskusi znova.", ai: { missing: " Opisa ni: v Vercelu ni ključa OPENAI_API_KEY.", invalid: " Opisa ni: ključ za AI (OPENAI_API_KEY) ni veljaven.", quota: " Opisa ni: na računu OpenAI ni kredita. Dodaj ga na platform.openai.com → Settings → Billing.", model: " Opisa ni: ključ nima dostopa do nobenega modela AI.", busy: " Opisa ni: AI je zaseden, poskusi znova.", empty: " AI ni vrnil opisa, poskusi znova.", nofacts: " Opisa ni: v zanesljivih virih nisem našel, o čem govori knjiga (AI si ne izmišljuje). Napiši ga sam ali dodaj ISBN." } as Record<string, string> }
    : { btn: "✨ Fill in the rest with AI", busy: "Looking it up…", need: "Type a title or ISBN first.", none: "Couldn't find anything. Try with the ISBN.", done: (x: string) => `Filled in: ${x}. Check and save.`, zero: "Everything is already filled in.", fail: "The search failed, try again.", ai: { missing: " No description: there's no OPENAI_API_KEY in Vercel.", invalid: " No description: the AI key (OPENAI_API_KEY) isn't valid.", quota: " No description: the OpenAI account has no credit. Add some at platform.openai.com → Settings → Billing.", model: " No description: the key has no access to any AI model.", busy: " No description: the AI is busy, try again.", empty: " The AI gave no description, try again.", nofacts: " No description: no reliable source says what the book is about (the AI never makes it up). Write it yourself or add the ISBN." } as Record<string, string> };
  const names: Record<string, [string, string]> = { title: ["naslov", "title"], author: ["avtor", "author"], isbn: ["ISBN", "ISBN"], pages: ["strani", "pages"], image_url: ["naslovnica", "cover"], price: ["cena", "price"], description_sl: ["opis SL", "SL description"], description_en: ["opis EN", "EN description"] };

  async function run() {
    const form = ref.current?.form;
    if (!form || busy) return;
    const el = (n: string) => form.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement | null;
    const val = (n: string) => el(n)?.value.trim() || "";
    if (!val("title") && !val("isbn")) { setMsg(L.need); return; }
    ran.current = true;
    setBusy(true); setMsg("");
    let r: AiFillResult;
    try { r = await aiFill({ title: val("title"), author: val("author"), isbn: el("isbn")?.dataset.ai ? "" : val("isbn"), lang: val("lang") || "en", format: val("format"), volume: val("volume") }); }
    catch { setBusy(false); setMsg(L.fail); return; }
    setBusy(false);
    if (r.error) { setMsg(r.error === "title-or-isbn" ? L.need : L.none); return; }
    const filled: string[] = [];
    for (const [k, v] of Object.entries(r)) {
      if (k === "ai" || k === "price_src" || k === "ai_detail" || k === "isbn_src") continue;
      const f = el(k);
      // Skip what the person typed; a value the AI filled earlier (still untouched) may be replaced.
      if (!f || v == null || v === "" || v === 0 || (f.value.trim() && !f.dataset.ai)) continue;
      f.value = String(v);
      f.dataset.ai = "1";
      const src = k === "price" && r.price_src ? (lang === "sl" ? { invoice: " (iz Pinceelovega računa)", list: " (katalog)", web: " (s spleta, preveri)" } : { invoice: " (from the Pinceel invoice)", list: " (list price)", web: " (from the web, check it)" })[r.price_src] : "";
      const chk = (k === "isbn" && r.isbn_src) || (k === "pages" && r.isbn_src) ? (lang === "sl" ? " (preveri)" : " (check)") : "";
      filled.push((names[k]?.[lang === "sl" ? 0 : 1] || k) + src + chk);
      f.style.background = "#fff6c2";
      f.addEventListener("input", () => { f.style.background = ""; delete f.dataset.ai; }, { once: true });
      f.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setMsg((filled.length ? L.done(filled.join(", ")) : r.description_en || r.image_url ? L.zero : L.none) + (r.ai ? (L.ai[r.ai] || "") + (r.ai_detail ? ` (${r.ai_detail})` : "") : ""));
  }

  useEffect(() => {
    if (!auto) return;
    const form = ref.current?.form;
    if (!form) return;
    const onBlur = (e: FocusEvent) => {
      const t = e.target as HTMLInputElement;
      if (t.name === "format" || t.name === "volume") { if (ran.current) run(); return; }
      if (ran.current || !["title", "author", "isbn", "lang"].includes(t.name)) return;
      const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value.trim();
      if (enough(form)) run();
    };
    form.addEventListener("focusout", onBlur);
    return () => form.removeEventListener("focusout", onBlur);
  });

  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <button ref={ref} type="button" className="sbtn dark" onClick={run} disabled={busy || !ready}>{busy ? L.busy : L.btn}</button>
      {!ready && !busy && <span className="muted small">{lang === "sl" ? "Najprej izpolni polja z *: naslov, avtor in jezik." : "First fill in the fields marked *: title, author and language."}</span>}
      {msg && <span className="muted small" role="status">{msg}</span>}
    </div>
  );
}
