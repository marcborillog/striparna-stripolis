"use client";
import { useRef, useState, useTransition } from "react";
import { Cover } from "@/components/Cover";
import { onlineApprove, onlineFill, onlinePhoto, onlineSave, onlineToggle } from "@/app/admin/actions";

type P = { id: number; title: string; author: string; price: string; stock: number; online: boolean; reviewed: boolean; image_url: string; description_sl: string; description_en: string; cover_search: string; pages: number; price_tbc: boolean; isbn: string; merch: boolean };
type L = Record<string, string>;

/** One comic in Online stock. Its buttons work in place: the card shows what it is doing and never jumps. */
export function OnlineItem({ p, t, inReview, lang, back }: { p: P; t: L; inReview: boolean; lang: "sl" | "en"; back: string }) {
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const run = (label: string, fn: () => Promise<string | void>) => {
    setBusy(label); setNote("");
    start(async () => { try { setNote((await fn()) || ""); } catch { setNote(t.failed); } finally { setBusy(""); } });
  };
  const sl = lang === "sl";
  const noSl = !p.description_sl, noEn = !p.description_en;
  const missing = [!p.pages && !p.merch && t.noPages, !p.image_url && t.noImg,
    noSl && noEn ? t.noDesc : noSl ? (sl ? "brez opisa v slovenščini" : "no Slovenian description") : noEn ? (sl ? "brez opisa v angleščini" : "no English description") : "",
    !p.author && t.noAuthor, !p.isbn && !p.merch && t.noIsbn].filter(Boolean) as string[];
  // Fixed in the full edit form (Stock), not here.
  const elsewhere = [p.price_tbc && (sl ? "cena ni potrjena" : "price to confirm")].filter(Boolean) as string[];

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
      {!busy && p.cover_search === "pending" && <div className="obusy soft" role="status"><span className="spin" />{t.busyAuto}</div>}
      <div className="othumb"><Cover key={p.image_url} src={p.image_url} title={p.title} author={p.author} /></div>
      <div className="obody">
        <div className="ohead">
          <b>{p.title}</b>
          <span className="muted small">{p.author || "—"} · {p.price} · {p.stock} {t.stock}</span>
          <span className="small" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span className={`tag ${p.online ? "ok" : ""}`}>{p.online ? t.on : t.off}</span>
            {missing.map(m => <span key={m} className="tag hot">{m}</span>)}
            {elsewhere.map(m => <span key={m} className="tag warn">{m}</span>)}
            {elsewhere.length > 0 && <a className="small" href={`/admin/inventory/${p.id}?back=${encodeURIComponent(back)}`}>{sl ? "Uredi v Zalogi →" : "Fix in Stock →"}</a>}
            {note && <span className="tag">{note}</span>}
          </span>
        </div>
        <fieldset className="oacts" disabled={!!busy}>
          <button type="button" className={`sbtn ${p.online ? "" : "dark"}`} onClick={() => run(p.online ? t.busyHide : t.busyShow, async () => { await onlineToggle(p.id); })}>{p.online ? t.hide : t.show}</button>
          <button type="button" className="sbtn" onClick={() => file.current?.click()}>{t.photo}</button>
          <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={e => photo(e.target.files?.[0])} />
          {missing.length > 0 && <button type="button" className="sbtn dark" onClick={() => run(t.busyFill, async () => {
            const r = await onlineFill(p.id);
            const names = (ks: string[]) => ks.map(k => t[`f_${k}`] || k).join(", ");
            return [r.filled.length ? `✓ ${t.filled} ${names(r.filled)}` : "", r.missing.length ? `${t.notFound} ${names(r.missing)}` : ""].filter(Boolean).join(" · ") || t.nothing;
          })}>{t.fill}</button>}
          {!p.image_url && p.cover_search === "none" && <span className="muted small coverf">{t.noneOnline}</span>}
          {inReview
            ? <button type="button" className="sbtn approve" onClick={() => run(t.busyApprove, async () => { setLeaving(true); await onlineApprove(p.id, true); })}>{t.approve}</button>
            : p.reviewed ? null : <button type="button" className="sbtn approve" onClick={() => run(t.busyApprove, async () => { await onlineApprove(p.id, true); return t.okApprove; })}>{t.approve}</button>}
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
