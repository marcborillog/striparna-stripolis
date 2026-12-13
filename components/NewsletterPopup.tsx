"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { subscribe, type FormState } from "@/app/actions";
import { LogoWord } from "./LogoWord";

/**
 * Newsletter signup pop-up (Marc, 12 Dec, design "B · Foto partida").
 * Never over the hero or the walk into the shop: it waits until the visitor has scrolled past the hero (or 600px
 * on pages without one) and neither animation is on screen, then appears a few seconds later. Closed = not shown again for 30 days; subscribed = never again.
 * Not shown on the cart and thanks pages (the cart has its own opt-in).
 */
const KEY = "nl-popup";
const WAIT_MS = 4000;
const SNOOZE_DAYS = 30;
// Animated sections the pop-up must never cover.
const QUIET = ".hw, .tour";

const T = {
  sl: {
    title: "Izvedite prvi",
    lead: "Novi stripi, ki prispejo na naše police, naš Book Club in tedenski dogodki: vsak ponedeljek v vašem e-poštnem predalu.",
    hype: "Pa še nekaj se obeta: kmalu odpremo čisto nov prostor v Stripolisu, kjer se bodo zbirali ustvarjalci in kjer bodo potekali dogodki. Naročite se, da ne zamudite ničesar!",
    soon: "Kmalu nov prostor",
    what: "Kaj vas zanima?",
    comics: "Stripi in grafični romani",
    kids: "Stripi za otroke in mlade bralce",
    events: "Dogodki v štacuni",
    email: "Vaš e-naslov",
    btn: "Prijavite me",
    fine: "En e-mail na teden. Odjava z enim klikom.",
    close: "Zapri",
    ok: "Hvala! Ste na seznamu.",
    err: "Preverite e-naslov.",
  },
  en: {
    title: "Be the first to know",
    lead: "New comics landing on our shelves, our Book Club and our weekly events: every Monday in your inbox.",
    hype: "And something's coming: we're about to open a brand-new space at Stripolis where creatives can gather and where the events will take place. Subscribe so you don't miss out!",
    soon: "New space soon",
    what: "What are you into?",
    comics: "New comics and our picks",
    kids: "",
    events: "Events at the shop",
    email: "Your email",
    btn: "Count me in",
    fine: "One email a week. Unsubscribe in one click.",
    close: "Close",
    ok: "Thanks! You're on the list.",
    err: "Please check your email.",
  },
};

function snoozed() {
  try {
    const v = localStorage.getItem(KEY);
    if (!v) return false;
    if (v === "subscribed") return true;
    return Date.now() - Number(v) < SNOOZE_DAYS * 864e5;
  } catch { return true; }
}

export function NewsletterPopup({ lang }: { lang: "sl" | "en" }) {
  const t = T[lang];
  const path = usePathname() || "";
  const [open, setOpen] = useState(false);
  const [comics, setComics] = useState(true);
  const [kids, setKids] = useState(false);
  const [events, setEvents] = useState(true);
  const [state, action, pending] = useActionState<FormState, FormData>(subscribe, {});
  const box = useRef<HTMLDivElement>(null);
  const skip = /\/(cart|thanks)(\/|$)/.test(path);

  useEffect(() => {
    if (skip || snoozed()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const threshold = () => {
      const hero = document.querySelector(".hw");
      return hero ? hero.getBoundingClientRect().bottom + window.scrollY - 80 : 600;
    };
    // Never over the animated parts (Marc, 13 Dec): the hero and the walk into the shop. While one of them
    // fills a good part of the screen, wait; the few seconds start again once the visitor has moved on.
    const busy = () => {
      const vh = window.innerHeight || 1;
      return Array.from(document.querySelectorAll(QUIET)).some(el => {
        const r = el.getBoundingClientRect();
        return (Math.min(r.bottom, vh) - Math.max(r.top, 0)) / vh > 0.2;
      });
    };
    const check = () => {
      const ready = window.scrollY >= threshold() && !busy();
      if (ready && !timer) timer = setTimeout(() => {
        timer = undefined;
        if (busy()) return;
        if (!snoozed()) setOpen(true);
        stop();
      }, WAIT_MS);
      if (!ready && timer) { clearTimeout(timer); timer = undefined; }
    };
    const stop = () => { window.removeEventListener("scroll", check); window.removeEventListener("resize", check); };
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check, { passive: true });
    return () => { stop(); if (timer) clearTimeout(timer); };
  }, [skip]);

  useEffect(() => {
    if (state.ok) try { localStorage.setItem(KEY, "subscribed"); } catch {}
  }, [state.ok]);

  useEffect(() => {
    if (!open) return;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function close() {
    setOpen(false);
    try { if (localStorage.getItem(KEY) !== "subscribed") localStorage.setItem(KEY, String(Date.now())); } catch {}
  }

  if (!open) return null;
  const lists = [comics && "comics", lang === "sl" && kids && "kids", events && "events"].filter(Boolean).join(",");
  return (
    <div className="nlp" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="nlp-box" role="dialog" aria-modal="true" aria-labelledby="nlp-title" tabIndex={-1} ref={box}>
        <button className="nlp-x" type="button" aria-label={t.close} onClick={close}>✕</button>
        <div className="nlp-ph"><span className="nlp-stamp">{t.soon}</span></div>
        <div className="nlp-bd">
          <LogoWord className="nlp-logo" />
          <h2 id="nlp-title">{t.title}</h2>
          <p className="nlp-ld">{t.lead}</p>
          <p className="nlp-hy">{t.hype}</p>
          {state.ok ? <p className="nlp-ok" role="status">✓ {t.ok}</p> : (
            <form action={action}>
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="lists" value={lists} />
              <p className="nlp-what">{t.what}</p>
              <label className="nlp-ck"><input type="checkbox" checked={comics} onChange={e => setComics(e.target.checked)} />{t.comics}</label>
              {lang === "sl" && <label className="nlp-ck"><input type="checkbox" checked={kids} onChange={e => setKids(e.target.checked)} />{t.kids}</label>}
              <label className="nlp-ck"><input type="checkbox" checked={events} onChange={e => setEvents(e.target.checked)} />{t.events}</label>
              <div className="nlp-row">
                <input className="nlp-em" name="email" type="email" required placeholder={t.email} aria-label={t.email} autoComplete="email" />
                <button className="nlp-go" disabled={pending || !lists}>{t.btn}</button>
              </div>
              {state.error && <p className="nlp-err" role="alert">{t.err}</p>}
              <p className="nlp-fine">{t.fine}</p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
