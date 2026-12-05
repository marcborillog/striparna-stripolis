"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Pinned manifesto: the section is taller than the screen, the text stays put
 * (position: sticky) and, as you scroll through the section, each word fades
 * from dim to full, marker highlights are painted in and crossed-out words get
 * struck through. Kinds: "" plain, "hl" marker highlight, "x" struck through.
 */
export function Reveal({ label, parts }: { label: ReactNode; parts: [string, string][] }) {
  const sec = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = sec.current;
    if (!el) return;
    const words = Array.from(el.querySelectorAll<HTMLElement>(".w"));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const span = Math.max(1, r.height - vh);
      const p = reduce ? 1 : Math.min(1, Math.max(0, -r.top / span));
      const n = words.length;
      const pos = p * 1.3 * (n + 1) - 1; // every word is lit by ~75% of the way through
      words.forEach((w, i) => {
        const t = Math.min(1, Math.max(0, pos - i));
        if (w.classList.contains("w--s")) {
          // marker words: the brush sweeps in, then the text turns dark on top of it
          w.style.setProperty("--mp", t.toFixed(3));
          w.style.color = t > 0.55 ? "var(--ink)" : `rgba(240, 237, 232, ${(0.14 + 0.86 * t).toFixed(3)})`;
        } else {
          w.style.opacity = String(0.14 + 0.86 * t);
        }
        if (w.classList.contains("w--x")) w.style.setProperty("--xp", Math.min(1, Math.max(0, (pos - i - 0.5) * 1.6)).toFixed(3));
      });
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, []);

  let k = 0;
  const split = (txt: string, cls: string) =>
    txt.split(/(\s+)/).map(t => (!t || /^\s+$/.test(t) ? t : <span key={k++} className={`w ${cls}`}>{t}</span>));
  const marker = (txt: string) => {
    const toks = txt.trim().split(/\s+/);
    return toks.map((t, i) => <span key={k++} className="w w--s">{i < toks.length - 1 ? `${t} ` : t}</span>);
  };
  return (
    <section ref={sec} className="manifesto dark torn">
      <div className="mani-pin">
        <div className="wrap">
          {label}
          <p className="reveal">
            {parts.map(([txt, kind], i) =>
              kind === "hl" ? <span key={`m${i}`} className="mk">{marker(txt)}</span>
              : kind === "x" ? <span key={`x${i}`} className="w w--x"><span className="x">{txt}</span></span>
              : split(txt, ""),
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
