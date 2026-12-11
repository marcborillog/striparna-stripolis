"use client";
import { useEffect, useRef, useState } from "react";
import { onlineFill } from "@/app/admin/actions";

type Item = { id: number; title: string };
type L = { title: string; lead: string; wait: string; busy: string; filled: string; notFound: string; nothing: string; failed: string; done: string; online: string; f: Record<string, string> };

/** After a box arrives: each new title is filled in (cover, pages, descriptions, author, ISBN) one by one, in view.
 *  It starts by itself and picks up where it stopped if the page was closed (titles stay 'pending' until searched). */
export function BoxEnrich({ items: initial, t }: { items: Item[]; t: L }) {
  // Frozen at first render: the page may refresh while titles are filled; this list keeps them all with their result.
  const [items] = useState(initial);
  const [state, setState] = useState<Record<number, string>>({});
  const [current, setCurrent] = useState<number | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !items.length) return;
    started.current = true;
    (async () => {
      for (const it of items) {
        setCurrent(it.id);
        try {
          const r = await onlineFill(it.id);
          const names = (ks: string[]) => ks.map(k => t.f[k] || k).join(", ");
          setState(s => ({ ...s, [it.id]: [r.filled.length ? `✓ ${t.filled} ${names(r.filled)}` : "", r.missing.length ? `${t.notFound} ${names(r.missing)}` : ""].filter(Boolean).join(" · ") || t.nothing }));
        } catch {
          setState(s => ({ ...s, [it.id]: t.failed }));
        }
      }
      setCurrent(null);
    })();
  }, [items, t]);
  if (!items.length) return null;
  const finished = Object.keys(state).length;
  return (
    <div className="box" role="status" style={{ borderColor: "var(--pink, #e0007a)" }}>
      <b>✨ {t.title} ({finished}/{items.length})</b>
      <p className="muted small" style={{ margin: "4px 0 8px" }}>{finished < items.length ? t.lead : t.done}</p>
      {items.map(it => (
        <div key={it.id} className="li small" style={{ display: "flex", gap: 8, alignItems: "baseline", padding: "3px 0" }}>
          <span className="grow" style={{ flex: 1 }}>{it.title}</span>
          <span className={state[it.id]?.startsWith("✓") ? "" : "muted"}>
            {state[it.id] ?? (current === it.id ? <><span className="spin" /> {t.busy}</> : t.wait)}
          </span>
        </div>
      ))}
      {finished === items.length && <p className="small" style={{ marginTop: 8 }}><a href="/admin/online?f=new">{t.online} →</a></p>}
    </div>
  );
}
