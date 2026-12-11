"use client";
import { useEffect, useRef, useState } from "react";
import { onlineFill } from "@/app/admin/actions";

type Item = { id: number; title: string };
type L = { title: string; lead: string; wait: string; busy: string; filled: string; notFound: string; nothing: string; failed: string; done: string; online: string; f: Record<string, string> };

/** After a box arrives: each new title is filled in (cover, pages, descriptions, author, ISBN) one by one, in view.
 *  It starts by itself and picks up where it stopped if the page was closed (titles stay 'pending' until searched).
 *  The page refreshes while this works: titles already shown stay on screen with their result; newly pending ones are added. */
export function BoxEnrich({ items: pending, t }: { items: Item[]; t: L }) {
  const [items, setItems] = useState<Item[]>(pending);
  const [state, setState] = useState<Record<number, string>>({});
  const [current, setCurrent] = useState<number | null>(null);
  const queued = useRef(new Set<number>());
  const running = useRef(false);
  const latest = useRef(items);
  latest.current = items;

  // Titles that became pending after the first render (e.g. "It's here" on another box): add them to the list.
  useEffect(() => {
    setItems(prev => { const have = new Set(prev.map(x => x.id)); const add = pending.filter(x => !have.has(x.id)); return add.length ? [...prev, ...add] : prev; });
  }, [pending]);

  // Work through the list one title at a time (one search at a time keeps costs and the server's time limit in check).
  useEffect(() => {
    if (running.current) return;
    const next = items.find(x => !queued.current.has(x.id));
    if (!next) return;
    running.current = true;
    (async () => {
      const nextUp = () => latest.current.find(x => !queued.current.has(x.id));
      for (let it = nextUp(); it; it = nextUp()) {
        queued.current.add(it.id);
        setCurrent(it.id);
        let text = t.failed;
        try {
          const r = await onlineFill(it.id);
          const names = (ks: string[]) => ks.map(k => t.f[k] || k).join(", ");
          text = [r.filled.length ? `✓ ${t.filled} ${names(r.filled)}` : "", r.missing.length ? `${t.notFound} ${names(r.missing)}` : ""].filter(Boolean).join(" · ") || t.nothing;
        } catch { /* shown as failed: it stays pending and is retried next time the page opens */ }
        const id = it.id;
        setState(s => ({ ...s, [id]: text }));
      }
      setCurrent(null);
      running.current = false;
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
          <span style={{ flex: 1 }}>{it.title}</span>
          <span className={state[it.id]?.startsWith("✓") ? "" : "muted"}>
            {state[it.id] ?? (current === it.id ? <><span className="spin" /> {t.busy}</> : t.wait)}
          </span>
        </div>
      ))}
      {finished === items.length && <p className="small" style={{ marginTop: 8 }}><a href="/admin/online?f=hidden">{t.online} →</a></p>}
    </div>
  );
}
