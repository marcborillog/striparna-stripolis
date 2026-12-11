"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Opt = [string, string];
/** Shop filters next to the result count: price range, only in stock, only new in, and the sort order.
 *  Everything lives in the URL (?p=&stock=&new=&sort=), so it combines with the category chips and the search, and can be shared. */
export function ShopFilters({ price, sort, stock, fresh, t }: {
  price: string; sort: string; stock: boolean; fresh: boolean | null;
  t: { price: string; prices: Opt[]; sort: string; sorts: Opt[]; stock: string; fresh: string };
}) {
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  // Uncontrolled (the box ticks at once); re-keyed so it follows the URL after back/forward or "clear filters".
  const set = (k: string, v: string) => {
    const u = new URLSearchParams(params.toString());
    if (v) u.set(k, v); else u.delete(k);
    router.push(`${path}${u.toString() ? `?${u}` : ""}`, { scroll: false });
  };
  return (
    <div className="shopf">
      <label className="sortsel small">
        <span>{t.price}</span>
        <select className="input" key={`p${price}`} defaultValue={price} onChange={e => set("p", e.target.value)}>
          {t.prices.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <label className="check small"><input type="checkbox" key={`k${stock}`} defaultChecked={stock} onChange={e => set("stock", e.target.checked ? "1" : "")} /> {t.stock}</label>
      {fresh !== null && <label className="check small"><input type="checkbox" key={`n${fresh}`} defaultChecked={fresh} onChange={e => set("new", e.target.checked ? "1" : "")} /> {t.fresh}</label>}
      <label className="sortsel small">
        <span>{t.sort}</span>
        <select className="input" key={`s${sort}`} defaultValue={sort} onChange={e => set("sort", e.target.value)}>
          {t.sorts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
    </div>
  );
}
