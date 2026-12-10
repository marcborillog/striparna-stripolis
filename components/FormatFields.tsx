"use client";
import { useState } from "react";

/** Format of the edition; the number field only shows when it means something: "Volume #" for a volume, "Issue #" for a single issue. */
export function FormatFields({ lang, format, volume }: { lang: "sl" | "en"; format: string; volume: number | null }) {
  const [f, setF] = useState(format);
  const sl = lang === "sl";
  const numLabel = f === "volume" ? (sl ? "Zvezek št." : "Volume #") : f === "issue" ? (sl ? "Številka št." : "Issue #") : "";
  return (
    <div className="row">
      <label>{sl ? "Oblika" : "Format"}<select className="ainput" name="format" value={f} onChange={e => setF(e.target.value)}>
        <option value="">{sl ? "— samostojna knjiga" : "— standalone book"}</option>
        <option value="volume">{sl ? "Zvezek serije" : "Volume of a series"}</option>
        <option value="complete">{sl ? "Integral / zbirka / omnibus" : "Complete / collected / omnibus"}</option>
        <option value="boxset">{sl ? "Komplet v škatli" : "Box set"}</option>
        <option value="issue">{sl ? "Posamezna številka" : "Single issue"}</option>
      </select></label>
      {numLabel
        ? <label>{numLabel}<input className="ainput" name="volume" type="number" min="0" defaultValue={volume ?? ""} /></label>
        : <input type="hidden" name="volume" value="" />}
    </div>
  );
}
