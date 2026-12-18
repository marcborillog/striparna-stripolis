"use client";
import { useRef, useState, useTransition } from "react";
import { Cover } from "@/components/Cover";
import { onlineFill, onlinePhoto, onlinePrice, onlineSave, onlineToggle } from "@/app/admin/actions";

type P = { id: number; title: string; author: string; price: string; price_raw: string; stock: number; online: boolean; reviewed: boolean; image_url: string; description_sl: string; description_en: string; cover_search: string; pages: number; price_tbc: boolean; price_zero: boolean; lookup_at: string | null; isbn: string; merch: boolean };
type L = Record<string, string>;

/** One comic in Online stock. Its buttons work in place: the card shows what it is doing and never jumps. */
export function OnlineItem({ p, t, list, lang, back }: { p: P; t: L; list: string; lang: "sl" | "en"; back: string }) {
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const price = useRef<HTMLInputElement>(null);
  const run = (label: string, fn: () => Promise<string | void>) => {
    setBusy(label); setNote("");
    start(async () => { try { setNote((await fn()) || ""); } catch { setNote(t.failed); } finally { setBusy(""); } });
  };
  const sl = lang === "sl";
  const noSl = !p.description_sl, noEn = !p.description_en;
  // Red: keeps it off the website. Orange: online but bare. Grey: nice to have.
  const red = [!p.pages && !p.merch && t.noPages, p.price_zero && t.noPrice].filter(Boolean) as string[];
  const orange = [!p.image_url && t.noImg,
    noSl && noEn ? t.noDesc : "",
    !p.author && !p.merch && t.noAuthor].filter(Boolean) as string[];
  // One language is enough (Marc, 18 Dec 2026: the publisher's English text is fine; the other site shows it too).
  const grey = [!p.isbn && !p.merch && t.noIsbn, !(noSl && noEn) && (noSl ? (sl ? "opis samo v angleščini" : "description in English only") : noEn ? (sl ? "opis samo v slovenščini" : "description in Slovenian only") : "")].filter(Boolean) as string[];
  // Something the sources could still give us (✨). After a search, the button says "search again" and the card says what wasn't found.
  const fillable = (!p.pages && !p.merch) || !p.image_url || (noSl && noEn) || (!p.author && !p.merch) || (!p.isbn && !p.merch);

  const photo = async (f?: File) => {
    if (!f) return;
    run(t.busyPhoto, async () => {
      const img = await createImageBitmap(f);
      const k = Math.min(1, 1000 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      await onlinePhoto(p.id, c.toDataURL("image/jpeg", 0.82));
      return t.okPhoto;
    });
  };

  return (
    <div className={`box oitem ${busy ? "is-busy" : ""} ${leaving ? "leaving" : ""}`} id={`p${p.id}`}>
      {busy && <div className="obusy" role="status"><span className="spin" />{busy}</div>}
      <div className="othumb"><Cover key={p.image_url} src={p.image_url} title={p.title} author={p.author} /></div>
      <div className="obody">
        <div className="ohead">
          <b>{p.title}</b>
          <span className="muted small">{p.author || "—"} · {p.price} · {p.stock} {t.stock}</span>
          <span className="small" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {/* Switched on but blocked (no pages / no price) is NOT on the website: say so, don't show a green tick. */}
            <span className={`tag ${p.online && !red.length ? "ok" : ""}`}>{p.online ? (red.length ? t.onBlocked : t.on) : t.off}</span>
            {red.map(m => <span key={m} className="tag hot">{m}</span>)}
            {orange.map(m => <span key={m} className="tag warn">{m}</span>)}
            {grey.map(m => <span key={m} className="tag">{m}</span>)}
            {p.lookup_at && fillable && !note && <span className="tag">✨ {t.searched} {p.lookup_at}</span>}
            {note && <span className="tag">{note}</span>}
          </span>
        </div>
        <fieldset className="oacts" disabled={!!busy}>
          {/* No page count or no price: it can't go on the website (the button says why instead). */}
          {p.online || !red.length
            ? <button type="button" className={`sbtn ${p.online ? "" : "dark"}`} onClick={() => run(p.online ? t.busyHide : t.busyShow, async () => { await onlineToggle(p.id); })}>{p.online ? t.hide : t.show}</button>
            : <button type="button" className="sbtn" disabled title={red.join(" · ")}>{t.show} 🔒</button>}
          <button type="button" className="sbtn" onClick={() => file.current?.click()}>{t.photo}</button>
          <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={e => photo(e.target.files?.[0])} />
          {fillable && <button type="button" className={`sbtn ${p.lookup_at ? "" : "dark"}`} onClick={() => run(t.busyFill, async () => {
            const r = await onlineFill(p.id);
            const names = (ks: string[]) => ks.map(k => t[`f_${k}`] || k).join(", ");
            return [r.filled.length ? `✓ ${t.filled} ${names(r.filled)}` : "", r.missing.length ? `${t.notFound} ${names(r.missing)} (${t.notAnywhere})` : ""].filter(Boolean).join(" · ") || t.nothing;
          })}>{p.lookup_at ? t.fillAgain : t.fill}</button>}
          {!p.image_url && p.cover_search === "none" && <span className="muted small coverf">{t.noneOnline}</span>}
          {(p.price_tbc || p.price_zero) && <span className="pricebox" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
            <input ref={price} className="ainput" style={{ width: 90 }} inputMode="decimal" defaultValue={p.price_zero ? "" : p.price_raw} aria-label={t.confirm} />
            <button type="button" className="sbtn" onClick={() => run(t.busySave, async () => (await onlinePrice(p.id, price.current?.value || "")) ? t.okPrice : t.badPrice)}>{t.confirm}</button>
          </span>}
        </fieldset>
        <details open={!p.pages || undefined}>
          <summary className="small">{t.edit}</summary>
          <form className="exp-form" style={{ marginTop: 10 }} onSubmit={e => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const v = { author: String(f.get("author") || ""), description_sl: String(f.get("description_sl") || ""), description_en: String(f.get("description_en") || ""), image_url: String(f.get("image_url") || ""), pages: Number(f.get("pages")) || 0 };
            run(t.busySave, async () => { await onlineSave(p.id, v); return t.okSave; });
          }}>
            <label>{t.author}<input className="ainput" name="author" defaultValue={p.author} key={`a${p.author}`} /></label>
            <label>{t.pages}<input className="ainput" name="pages" type="number" min="0" defaultValue={p.pages || ""} key={`p${p.pages}`} /></label>
            <label>{t.sl}<textarea className="ainput" name="description_sl" rows={3} defaultValue={p.description_sl} key={`s${p.description_sl}`} /></label>
            <label>{t.en}<textarea className="ainput" name="description_en" rows={3} defaultValue={p.description_en} key={`e${p.description_en}`} /></label>
            <label>{t.img}<input className="ainput" name="image_url" defaultValue={p.image_url} key={`i${p.image_url}`} /></label>
            <button className="sbtn dark" style={{ justifySelf: "start" }} disabled={!!busy}>{t.save}</button>
          </form>
        </details>
      </div>
    </div>
  );
}
