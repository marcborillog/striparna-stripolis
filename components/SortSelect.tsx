"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Shop sort order, kept in the URL (?sort=) together with the filter and search. */
export function SortSelect({ value, options, label }: { value: string; options: [string, string][]; label: string }) {
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  return (
    <label className="sortsel small">
      <span>{label}</span>
      <select className="input" value={value} onChange={e => {
        const u = new URLSearchParams(params.toString());
        if (e.target.value) u.set("sort", e.target.value); else u.delete("sort");
        router.push(`${path}${u.toString() ? `?${u}` : ""}`, { scroll: false });
      }}>
        {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
}
