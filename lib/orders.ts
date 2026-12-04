import { sql } from "./db";

/** Take ordered copies off the shelf count (never below zero). */
export async function takeStock(orderId: number) {
  await sql`
    update products p set stock = greatest(0, p.stock - oi.qty), updated_at = now()
    from order_items oi where oi.order_id = ${orderId} and oi.product_id = p.id`;
}
