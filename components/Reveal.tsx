"use client";
import { useEffect, useRef } from "react";

/** Manifesto text that lights up word by word as you scroll; highlighted words get a marker box. */
export function Reveal({ parts }: { parts: [string, string][] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const words = Array.from(el.querySelectorAll<HTMLElement>(".w"));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { words.forEach(w => w.classList.add("on")); return; }
    el.classList.add("live");
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the text enters the lower part of the screen, 1 when it reaches the upper third
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.55 + r.height * 0.6)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("on", i < n));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, []);
  let k = 0;
  return (
    <p ref={ref} className="reveal">
      {parts.map(([txt, kind], i) =>
        kind === "hl"
          ? <span key={i} className="w hl">{txt}</span>
          : txt.split(/(\s+)/).map((t, j) => (/^\s+$/.test(t) || !t ? t : <span key={`${i}-${j}-${k++}`} className="w">{t}</span>)),
      )}
    </p>
  );
}
