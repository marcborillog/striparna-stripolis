import type { Hours } from "./types";

/** One day's opening times as text: "09:00–15:00", or "10:00–13:00, 14:00–18:00" with a lunch break. */
export function hoursText(h: Hours, closed: string) {
  if (!h.is_open) return closed;
  if (h.break_from && h.break_to) return `${h.opens}–${h.break_from}, ${h.break_to}–${h.closes}`;
  return `${h.opens}–${h.closes}`;
}

/** Days with the same times grouped, for short lists: [["Mon–Fri", "09:00–15:00"], ["Sat", "10:00–13:00, 14:00–18:00"], ["Sun", "closed"]]. */
export function hoursGroups(hours: Hours[], daysShort: string[], closed: string): [string, string][] {
  const out: { from: number; to: number; text: string }[] = [];
  for (const h of [...hours].sort((a, b) => a.dow - b.dow)) {
    const text = hoursText(h, closed);
    const last = out[out.length - 1];
    if (last && last.text === text && last.to === h.dow - 1) last.to = h.dow;
    else out.push({ from: h.dow, to: h.dow, text });
  }
  return out.map(g => [g.from === g.to ? daysShort[g.from] : `${daysShort[g.from]}–${daysShort[g.to]}`, g.text]);
}

/** schema.org opening hours: a day with a break becomes two blocks. */
export function hoursSchema(hours: Hours[]) {
  const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  return hours.filter(h => h.is_open).flatMap(h => {
    const spans = h.break_from && h.break_to ? [[h.opens, h.break_from], [h.break_to, h.closes]] : [[h.opens, h.closes]];
    return spans.map(([opens, closes]) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: names[h.dow], opens, closes }));
  });
}
