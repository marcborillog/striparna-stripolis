import { revalidateTag } from "next/cache";
import { sql } from "./db";

/** Stock changed: the cached product list (lib/data.ts) must be read again. Outside an action or route
 *  (a page render) Next refuses; the list then refreshes within a minute anyway. */
const stockChanged = () => { try { revalidateTag("products"); } catch { /* render: wait for the 60 s refresh */ } };

class Short extends Error { constructor(public title: string) { super("short"); } }

/**
 * Take an order's copies off the shelf, exactly once per order (a double click or a repeated webhook does nothing).
 * strict: all or nothing. If any title has fewer copies than ordered, nothing is taken and ok is false.
 * Not strict (a payment that already went through): takes what there is and returns the titles that were short.
 */
export async function takeStock(orderId: number, strict = false): Promise<{ ok: boolean; short: string[] }> {
  try {
    return await sql.begin(async tx => {
      const [o] = await tx`update orders set stock_taken = true where id = ${orderId} and not stock_taken returning id`;
      if (!o) return { ok: true, short: [] };
      const items = await tx<{ product_id: number; qty: number; title: string }[]>`
        select product_id, sum(qty)::int as qty, min(title) as title from order_items
        where order_id = ${orderId} and product_id is not null group by product_id`;
      const short: string[] = [];
      for (const i of items) {
        // Glasses and cocktails poured from bottles (Marc, 22 Dec 2026) have no stock count.
        const [r] = await tx`update products set stock = case when poured then stock else stock - ${i.qty} end, updated_at = now()
          where id = ${i.product_id} and (poured or stock >= ${i.qty}) returning id`;
        if (r) continue;
        if (strict) throw new Short(i.title);
        short.push(i.title);
        await tx`update products set stock = 0, updated_at = now() where id = ${i.product_id}`;
      }
      if (short.length) await tx`update orders set short = ${short.join("\n")} where id = ${orderId}`;
      return { ok: true, short };
    }).finally(stockChanged);
  } catch (e) {
    if (e instanceof Short) return { ok: false, short: [e.title] };
    throw e;
  }
}

/** Put an order's copies back on the shelf, only if it had taken them (and only once). */
export async function putBackStock(orderId: number) {
  await sql.begin(async tx => {
    const [o] = await tx`update orders set stock_taken = false where id = ${orderId} and stock_taken returning id`;
    if (!o) return;
    await tx`update products p set stock = p.stock + x.qty, updated_at = now()
      from (select product_id, sum(qty)::int as qty from order_items where order_id = ${orderId} and product_id is not null group by product_id) x
      where x.product_id = p.id and not p.poured`;
  });
  stockChanged();
}

/** Card checkouts that were never finished hold their copies; give them back if Stripe's "expired" message never came. */
export async function releaseStaleCheckouts() {
  const stale = await sql<{ id: number }[]>`
    update orders set status = 'cancelled' where status = 'pending_payment' and created_at < now() - interval '3 hours' returning id`;
  for (const o of stale) await putBackStock(o.id);
}
