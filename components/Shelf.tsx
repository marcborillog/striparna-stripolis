"use client";
import { useRef, type ReactNode } from "react";

export function Shelf({ head, children, prev, next, className = "" }: { head: ReactNode; children: ReactNode; prev: string; next: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const go = (dir: number) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };
  return (
    <>
      <div className="sec-head">
        {head}
        <div className="shelf-nav">
          <button aria-label={prev} onClick={() => go(-1)}>←</button>
          <button aria-label={next} onClick={() => go(1)}>→</button>
        </div>
      </div>
      <div className={`shelf ${className}`} ref={ref} tabIndex={0}
        onKeyDown={e => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
        {children}
      </div>
    </>
  );
}
