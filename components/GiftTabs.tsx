"use client";
import { useState, type ReactNode } from "react";

/** Gift ideas page: big tiles to pick who the gift is for; only the picked list shows (Marc, 12 Dec). */
export function GiftTabs({ tabs, label }: { tabs: { key: string; title: string; lead: string; count: string; panel: ReactNode }[]; label: string }) {
  const [on, setOn] = useState(tabs[0]?.key);
  return (
    <>
      <div className="gf-tiles" role="tablist" aria-label={label}>
        {tabs.map(t => (
          <button key={t.key} role="tab" id={`gf-t-${t.key}`} aria-selected={on === t.key} aria-controls={`gf-p-${t.key}`}
            className={on === t.key ? "on" : ""} onClick={() => setOn(t.key)}>
            <b>{t.title}</b><span>{t.lead}</span><i>{t.count}</i>
          </button>
        ))}
      </div>
      {tabs.map(t => (
        <div key={t.key} role="tabpanel" id={`gf-p-${t.key}`} aria-labelledby={`gf-t-${t.key}`} hidden={on !== t.key}>{t.panel}</div>
      ))}
    </>
  );
}
