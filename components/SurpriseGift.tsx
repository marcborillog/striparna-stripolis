"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Surprise gift: the shop's kraft envelope, pinned while you scroll. The closed
 * envelope drops in and settles, opens (cross-fade to the open photo), then a
 * wrapped comic slides up out of its mouth, between the back and the front panel
 * (surprise-gift-open-front.webp is the front panel cut out of the open photo). Progress follows the scroll (scroll back up and it goes back in).
 */
export function SurpriseGift({ head, note, peek, label, children }: { head: ReactNode; note: string; peek?: string; label: string; children?: ReactNode }) {
  const sec = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = sec.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      // Start a little before the section pins, so the envelope is already moving as it arrives.
      const p = reduce ? 1 : Math.min(1, Math.max(0, (window.innerHeight * 0.35 - r.top) / (span + window.innerHeight * 0.35)));
      el.style.setProperty("--p", p.toFixed(4));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <section ref={sec} className="sgift" aria-label={label}>
      <div className="sgift-pin">
        <div className="wrap sgift-grid">
          <div className="sgift-copy">{head}</div>
          <div className="sgift-stage" aria-hidden="true">
            <div className="sgift-env">
              {/* eslint-disable @next/next/no-img-element */}
              <img className="closed" src="/img/surprise-gift.webp" alt="" />
              <img className="open" src="/img/surprise-gift-open.webp" alt="" />
              <div className="sgift-comic">
                {peek && <img src={peek} alt="" referrerPolicy="no-referrer" />}
                <span>?</span>
              </div>
              <img className="open front" src="/img/surprise-gift-open-front.webp" alt="" />
              {/* eslint-enable @next/next/no-img-element */}
            </div>
            <div className="sgift-shadow" />
          </div>
          <p className="sgift-note">{note}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
