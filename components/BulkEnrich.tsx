"use client";
import { useState } from "react";
import { onlineEnrich } from "@/app/admin/actions";

/** "Cover + description for all": works through the list three at a time and shows how far it got. */
export function BulkEnrich({ ids, label, doing, doneLabel }: { ids: number[]; label: string; doing: string; doneLabel: string }) {
  const [n, setN] = useState(-1);
  if (!ids.length) return null;
  const go = async () => {
    setN(0);
    let i = 0, finished = 0;
    const worker = async () => { while (i < ids.length) { const id = ids[i++]; try { await onlineEnrich(id); } catch { /* next */ } setN(++finished); } };
    await Promise.all([worker(), worker(), worker()]);
  };
  const running = n >= 0 && n < ids.length;
  return (
    <div className="box bulk">
      {n < 0 && <button type="button" className="btn" onClick={go}>{label} ({ids.length})</button>}
      {running && <span className="bulkrun"><span className="spin" />{doing} {n} / {ids.length}</span>}
      {n >= ids.length && <span>✓ {doneLabel}</span>}
      {n >= 0 && <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${Math.round(Math.max(n, 0) / ids.length * 100)}%` }} /></div>}
    </div>
  );
}
