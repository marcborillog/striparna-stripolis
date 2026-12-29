import { weeklyPinceel } from "../../lib/pinceel-check";
import { sql } from "../../lib/db";

/** Weekly Pinceel check, Monday 06:00 UTC (was a Vercel cron calling /api/cron/pinceel). Runs at most once in 5 days. */
export default async () => {
  const [row] = await sql<{ value: { at: string } }[]>`select value from settings where key = 'pinceel_weekly'`;
  if (row?.value?.at && Date.now() - new Date(row.value.at).getTime() < 5 * 864e5) return;
  await weeklyPinceel();
};

export const config = { schedule: "0 6 * * 1" };
