import { sql } from "@/lib/db";
import { nowInLjubljana } from "@/lib/format";

/**
 * The comic of the month = the comic of this month's Book Club event
 * (the next one if this month has none yet, otherwise the latest past one). Null if no club event has a comic.
 */
export async function comicOfMonth(): Promise<number | null> {
  const today = nowInLjubljana().date;
  const [row] = await sql<{ product_id: number }[]>`
    select product_id from events
    where kind = 'club' and product_id is not null
    order by (date_trunc('month', day) = date_trunc('month', ${today}::date)) desc, (day >= ${today}::date) desc,
             case when day >= ${today}::date then day end asc, day desc
    limit 1`;
  return row?.product_id ?? null;
}

/** True when no Book Club is planned from today on: time to pick the next one (shown as a reminder in the admin). */
export async function clubNeeded(): Promise<boolean> {
  const today = nowInLjubljana().date;
  const [row] = await sql<{ n: number }[]>`select count(*)::int as n from events where kind = 'club' and day >= ${today}::date`;
  return row.n === 0;
}
