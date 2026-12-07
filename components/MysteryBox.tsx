"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Christmas mystery box: a plain kraft box, pinned while you scroll. The lid
 * swings open, a wrapped comic with a "?" rises out and a handwritten note
 * appears. Progress is tied to scroll position (scroll back up and it closes).
 */
export function MysteryBox({ head, note, peek, children }: { head: ReactNode; note: string; peek?: string; children?: ReactNode }) {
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
      const p = reduce ? 1 : Math.min(1, Math.max(0, -r.top / span));
      el.style.setProperty("--p", p.toFixed(4));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <section ref={sec} className="mbox" aria-label="Mystery box">
      <div className="mbox-pin">
        <div className="wrap mbox-grid">
          <div className="mbox-copy">{head}</div>
          <div className="mbox-stage" aria-hidden="true">
            <div className="mbox-box">
              <div className="f bottom" />
              <div className="f back" />
              <div className="f left" />
              <div className="f right" />
              <div className="comic">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {peek && <img src={peek} alt="" referrerPolicy="no-referrer" />}
                <b className="wrap-paper" /><span>?</span><i />
              </div>
              <div className="f front"><b>STRIPOLIS</b><em>?</em></div>
              <div className="lid"><div className="f lid-top"><span className="tape" /></div><div className="f lid-flap" /></div>
            </div>
            <div className="mbox-shadow" />
          </div>
          <p className="mbox-note">{note}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
