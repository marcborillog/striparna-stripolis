"use client";
import { useEffect, useRef, useState } from "react";

const COLORS = ["#e8124f", "#1f1f1f", "#c9b99a", "#8a7f6c", "#d9cfbd", "#3a3631", "#a80d3a"];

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
  // Our own covers come in sizes: a small copy for cards, the full one on the product page.
  const url = src.startsWith("/img/p/") ? `${src}${src.includes("?") ? "&" : "?"}w=${eager ? 800 : 400}` : src;
  return (
    <div className="cover">
      {sticker}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} src={url} alt={`${title} (${author})`} loading={eager ? "eager" : "lazy"} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </div>
  );
}
