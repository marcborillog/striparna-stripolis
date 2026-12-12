"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Walk into the shop (Marc, 12 Dec): the full-width photo under the Comic of the month.
 * 0 = outside: tap the door, it swings open and we walk in.
 * 1 = inside (armchairs and shelves): tap the shelf and we walk up to it.
 * 2 = a shelf up close. From there: go to the online shop, or step back outside.
 * Hotspots are fractions of each photo; the frame keeps the photo's crop predictable (16:9 desktop, 3:4 phone).
 */
const T = {
  en: { door: "Open the door", shelf: "Take a look at the shelf", shop: "Browse the shop", out: "Back outside", label: "The shop" },
  sl: { door: "Odprite vrata", shelf: "Poglejte na polico", shop: "V trgovino", out: "Nazaj ven", label: "Striparna" },
};

export function ShopWalk({ lang }: { lang: string }) {
  const t = lang === "en" ? T.en : T.sl;
  const [stage, setStage] = useState(0);
  const [moving, setMoving] = useState<"" | "door" | "shelf" | "out">("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const go = (kind: "door" | "shelf" | "out", next: number) => {
    if (moving) return;
    const still = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) { setStage(next); return; }
    setMoving(kind);
    timer.current = setTimeout(() => { setStage(next); setMoving(""); }, kind === "door" ? 2000 : kind === "shelf" ? 1300 : 500);
  };

  return (
    <section className={`space sw stage-${stage}${moving ? ` go-${moving}` : ""}`} aria-label={`${t.label} · Poljanska 11`}>
      <div className="sw-frame">
        <div className="sw-layer sw-out" aria-hidden={stage !== 0}>
          <img src="/img/shop-front.jpg" alt={lang === "sl" ? "Vhod v Striparno Stripolis na Poljanski 11" : "The front of Striparna Stripolis at Poljanska 11"} loading="lazy" />
          {stage === 0 && <button className="sw-hot sw-hot-door" onClick={() => go("door", 1)} onPointerEnter={() => { new Image().src = "/img/shop-room.jpg"; }}>
            <span>{t.door}</span>
          </button>}
        </div>
        <div className="sw-layer sw-in" aria-hidden={stage !== 1}>
          <img src="/img/shop-room.jpg" alt={lang === "sl" ? "Fotelja in police v Striparni Stripolis" : "Armchairs and shelves inside Striparna Stripolis"} loading="lazy" />
          {stage === 1 && <button className="sw-hot sw-hot-shelf" onClick={() => go("shelf", 2)} onPointerEnter={() => { new Image().src = "/img/shelf-ladies.jpg"; }}>
            <span>{t.shelf}</span>
          </button>}
        </div>
        <div className="sw-layer sw-shelf" aria-hidden={stage !== 2}>
          <img src="/img/shelf-ladies.jpg" alt={lang === "sl" ? "Polica s stripi v Striparni Stripolis" : "A shelf of comics at Striparna Stripolis"} loading="lazy" />
        </div>
        {/* the door leaf, on top of everything: it swings open onto the room behind it */}
        <span className="sw-door" aria-hidden="true"><span className="sw-door-panel" /></span>
      </div>
      <div className="sw-cap wrap">
        <span className="eyebrow">{t.label}</span>
        <b>Poljanska 11, Ljubljana</b>
        {stage === 2 && !moving && (
          <span className="sw-acts">
            <a className="btn pink" href={`/${lang}/shop`}>{t.shop} →</a>
            <button className="btn ghost" onClick={() => go("out", 0)}>↺ {t.out}</button>
          </span>
        )}
      </div>
    </section>
  );
}
