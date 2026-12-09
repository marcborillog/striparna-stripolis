"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Surprise gift: the shop's kraft envelope, pinned while you scroll. The envelope
 * drops in and settles, then a wrapped comic slides up out of it and a handwritten
 * note appears. Progress follows the scroll (scroll back up and it goes back in).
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
            <div className="sgift-comic">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {peek && <img src={peek} alt="" referrerPolicy="no-referrer" />}
              <span>?</span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="sgift-env" src="/img/surprise-gift.webp" alt="" />
            <div className="sgift-shadow" />
          </div>
          <p className="sgift-note">{note}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
