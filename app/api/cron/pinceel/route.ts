import { sql } from "@/lib/db";
import { weeklyPinceel } from "@/lib/pinceel-check";

/**
 * Weekly Pinceel check (Marc, 17 Dec 2026), run by Vercel cron on Monday mornings (vercel.json): looks up every title
 * in Missing and Last copy, and emails the shop what changed at Pinceel since the last check.
 * Anyone could call this URL, so it runs at most once every 5 days and only ever emails our own inbox.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const [row] = await sql<{ value: { at: string } }[]>`select value from settings where key = 'pinceel_weekly'`;
  if (row?.value?.at && Date.now() - new Date(row.value.at).getTime() < 5 * 864e5) return Response.json({ skipped: "ran this week", at: row.value.at });
  const r = await weeklyPinceel();
  return Response.json({ checked: r.checked, in: r.back.length, out: r.gone.length, mailed: r.mailed });
}
