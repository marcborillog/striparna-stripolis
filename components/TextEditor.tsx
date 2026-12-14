"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/* Edit the website's texts right on the page (Marc, 14 Dec 2026). Only rendered for someone logged in to the admin.
 * Turn it on with the "Edit texts" button (or ?edit=1): every text that can be edited gets a dotted outline;
 * click it to change it. Same rules as Admin → Texts: when one language changes, the other is marked to check. */

type T = { key: string; sl?: string; en?: string; check: { sl: boolean; en: boolean } };
type Hit = { key: string; value: string };
const norm = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s→←↺✓·•]+|[\s→←↺✓]+$/g, "").trim();
const GROUP: Record<string, [string, string]> = {
  site: ["Skupno", "Shared"], hero: ["Uvod", "Opening"], about: ["O nas", "About"], visit: ["Obiščite nas", "Visit us"], home: ["Domača stran", "Home"],
  gifts: ["Darila", "Gift ideas"], cart: ["Košarica", "Cart"], shipping: ["Dostava", "Shipping"], privacy: ["Zasebnost", "Privacy"],
};

export function TextEditor({ lang }: { lang: "sl" | "en" }) {
  const sl = lang === "sl";
  const other = sl ? "en" : "sl";
  const [on, setOn] = useState(false);
  const [texts, setTexts] = useState<T[] | null>(null);
  const [open, setOpen] = useState<Hit[] | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const byValue = useRef(new Map<string, string[]>());

  useEffect(() => {
    const want = new URLSearchParams(location.search).get("edit") === "1" || sessionStorage.getItem("text-edit") === "1";
    if (want) setOn(true);
  }, []);
  useEffect(() => {
    sessionStorage.setItem("text-edit", on ? "1" : "0");
    if (!on || texts) return;
    fetch("/api/texts", { cache: "no-store" }).then(r => (r.ok ? r.json() : Promise.reject(r.status))).then(setTexts).catch(() => setErr(sl ? "Besedil ni bilo mogoče naložiti." : "Couldn't load the texts."));
  }, [on, texts, sl]);
  useEffect(() => {
    const m = new Map<string, string[]>();
    for (const t of texts || []) { const v = t[lang]; if (!v) continue; const n = norm(v); if (n.length < 2) continue; m.set(n, [...(m.get(n) || []), t.key]); }
    byValue.current = m;
  }, [texts, lang]);

  /** The editable texts directly inside an element (its own text nodes, not its children's). */
  const hitsIn = useCallback((el: Element): Hit[] => {
    const out: Hit[] = [];
    for (const n of Array.from(el.childNodes)) {
      if (n.nodeType !== 3) continue;
      const v = norm(n.textContent || "");
      const keys = v && byValue.current.get(v);
      if (keys) for (const k of keys) if (!out.some(h => h.key === k)) out.push({ key: k, value: v });
    }
    return out;
  }, []);

  // Outline every element with an editable text; again whenever the page changes (menus, the shop tour …).
  useEffect(() => {
    if (!on || !texts) return;
    let raf = 0;
    const mark = () => {
      document.querySelectorAll("[data-tx]").forEach(e => e.removeAttribute("data-tx"));
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest(".txe-ui, script, style, noscript")) continue;
        const v = norm(n.textContent || "");
        if (v && byValue.current.has(v)) el.setAttribute("data-tx", "");
      }
    };
    mark();
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(mark); });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    const click = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t || t.closest(".txe-ui")) return;
      const el = t.closest("[data-tx]");
      if (!el) return;
      e.preventDefault(); e.stopPropagation();
      const hits = hitsIn(el);
      if (!hits.length) return;
      setDraft(Object.fromEntries(hits.map(h => [h.key, texts.find(x => x.key === h.key)?.[lang] ?? h.value])));
      setOpen(hits); setErr("");
    };
    document.addEventListener("click", click, true);
    document.documentElement.classList.add("txe-on");
    return () => { mo.disconnect(); cancelAnimationFrame(raf); document.removeEventListener("click", click, true); document.documentElement.classList.remove("txe-on"); document.querySelectorAll("[data-tx]").forEach(e => e.removeAttribute("data-tx")); };
  }, [on, texts, lang, hitsIn]);

  const save = async () => {
    if (!open) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/texts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lang, values: draft }) }).catch(() => null);
    if (!r?.ok) { setBusy(false); setErr(sl ? "Ni shranjeno. Poskusite znova." : "Not saved. Try again."); return; }
    location.reload();
  };

  const info = (k: string) => texts?.find(t => t.key === k);
  const checks = texts?.filter(t => t.check[lang]).length ?? 0;
  return (
    <div className="txe-ui">
      {!on && <button className="txe-toggle" onClick={() => setOn(true)}>✎ {sl ? "Uredi besedila" : "Edit texts"}</button>}
      {on && !open && (
        <div className="txe-bar">
          <span className="txe-hint" role="status">{err || (texts ? (sl ? "Kliknite na besedilo s pikčasto obrobo, da ga spremenite." : "Click any text with a dotted outline to change it.") : (sl ? "Nalagam …" : "Loading …"))}</span>
          <nav className="txe-links">
            <a href={`/admin/texts?list=1${checks ? "&f=check" : ""}`}>{sl ? "Seznam besedil" : "List of texts"}{checks ? ` · ${checks} ${sl ? "za pregled" : "to check"}` : ""}</a>
            <a href="/admin">{sl ? "Štacuna" : "Admin"}</a>
          </nav>
          <button className="txe-toggle on" onClick={() => { setOn(false); setOpen(null); }}>✓ {sl ? "Končaj" : "Done"}</button>
        </div>
      )}
      {open && (
        <div className="txe-panel" role="dialog" aria-label={sl ? "Uredi besedilo" : "Edit text"}>
          {open.map(h => {
            const t = info(h.key);
            const g = GROUP[h.key.split(".")[0]];
            return (
              <label key={h.key} className="txe-field">
                <span className="txe-where">{g ? g[sl ? 0 : 1] : ""} · <code>{h.key.split(".").slice(1).join(".")}</code></span>
                <textarea value={draft[h.key] ?? ""} onChange={e => setDraft(d => ({ ...d, [h.key]: e.target.value }))} rows={Math.min(8, Math.max(2, Math.ceil((draft[h.key] || "").length / 48)))} lang={lang} autoFocus={h === open[0]} />
                {t?.[other] && <span className="txe-other"><b>{other.toUpperCase()}</b> {t[other]}</span>}
              </label>
            );
          })}
          <p className="txe-note">{sl ? "Ko shranite, se angleška različica označi, da jo Marc preveri." : "When you save, the Slovenian is marked for Izar to check."}</p>
          {err && <p className="txe-err">{err}</p>}
          <div className="txe-acts">
            <button className="txe-save" onClick={save} disabled={busy}>{busy ? "…" : sl ? "Shrani" : "Save"}</button>
            <button onClick={() => setOpen(null)}>{sl ? "Prekliči" : "Cancel"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
