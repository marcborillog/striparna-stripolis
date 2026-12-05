import type { Lang } from "./types";

export const euro = (cents: number, lang: Lang = "sl") =>
  new Intl.NumberFormat(lang === "sl" ? "sl-SI" : "en-IE", { style: "currency", currency: "EUR" }).format(cents / 100);

export const TZ = "Europe/Ljubljana";

/** Today's date (YYYY-MM-DD), weekday (0 = Monday) and HH:MM in Ljubljana. */
export function nowInLjubljana(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find(p => p.type === t)?.value || "";
  const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
  return { date: `${get("year")}-${get("month")}-${get("day")}`, dow: wd, time: `${get("hour")}:${get("minute")}` };
}

export function addDaysISO(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function dowOfISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}
