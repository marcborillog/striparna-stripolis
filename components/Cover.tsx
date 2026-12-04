"use client";
import { useEffect, useRef, useState } from "react";

const COLORS = ["#e8b04a", "#d9542e", "#2b5f86", "#6f8a3a", "#c9875a", "#8a5a7a", "#5f9aa0"];

export function Cover({ src, title, author, badge, badgeLabel, eager }: {
  src: string; title: string; author: string; badge?: string; badgeLabel?: string; eager?: boolean;
}) {
  const [failed, setFailed] = useState(!src);
  const ref = useRef<HTMLImageElement>(null);
  // The image can fail before React hydrates, when onError is not attached yet.
  useEffect(() => { const i = ref.current; if (i && i.complete && i.naturalWidth === 0) setFailed(true); }, []);
  const sticker = badge && badgeLabel ? <span className={`sticker ${badge}`}>{badgeLabel}</span> : null;
  if (failed) {
    const c = COLORS[[...title].reduce((s, ch) => s + ch.charCodeAt(0), 0) % COLORS.length];
    return (
      <div className="cover fallback" style={{ background: c }}>
        {sticker}
        <span>{title}<small>{author}</small></span>
      </div>
    );
  }
  return (
    <div className="cover">
      {sticker}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} src={src} alt={`${title} (${author})`} loading={eager ? "eager" : "lazy"} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </div>
  );
}
