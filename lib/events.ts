import { unstable_cache } from "next/cache";
import { sql } from "@/lib/db";
import { addDaysISO, nowInLjubljana } from "@/lib/format";

/* Shop events and the Book of the Month: shared by /admin/events, the weekly newsletter and the website. */

export type Repeat = "" | "weekly" | "biweekly" | "monthly";
export type EventRow = {
  id: number; day: string; time: string; title_sl: string; title_en: string; body_sl: string; body_en: string;
  repeat: Repeat; until: string | null; image_v: number; has_image: boolean; highlighted: boolean;
};
export type BookOfMonth = {
  month: string; // YYYY-MM-01
  product: { id: number; slug: string; title: string; author: string; price_cents: number; image_url: string | null; lang: string } | null;
  why_sl: string; why_en: string; club_time: string;
};

export const monthStart = (iso: string) => iso.slice(0, 7) + "-01";
export const addMonths = (iso: string, n: number) => {
  const [y, m] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
};
const dow = (iso: string) => (new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7; // 0 = Monday

/** The first Monday of the month that `iso` falls in: the Book Club day. */
export function firstMonday(iso: string) {
  const first = monthStart(iso);
  return addDaysISO(first, (7 - dow(first)) % 7);
}

/** The n-th <weekday> of a month (n from 1), or null when that month has no such day (a 5th one). */
function nthWeekday(month: string, weekday: number, n: number) {
  const first = monthStart(month);
  const d = addDaysISO(first, ((weekday - dow(first) + 7) % 7) + (n - 1) * 7);
  return d.slice(0, 7) === first.slice(0, 7) ? d : null;
}

/** Every date in [from, to] on which the event happens. */
export function occurrences(e: Pick<EventRow, "day" | "repeat" | "until">, from: string, to: string): string[] {
  const end = e.until && e.until < to ? e.until : to;
  if (!e.repeat) return e.day >= from && e.day <= end ? [e.day] : [];
  const out: string[] = [];
  if (e.repeat === "monthly") {
    const n = Math.ceil(Number(e.day.slice(8, 10)) / 7), wd = dow(e.day);
    for (let m = monthStart(e.day); m <= end; m = addMonths(m, 1)) {
      const d = nthWeekday(m, wd, n);
      if (d && d >= e.day && d >= from && d <= end) out.push(d);
    }
    return out;
  }
  const step = e.repeat === "biweekly" ? 14 : 7;
  let d = e.day;
  if (d < from) { const gap = Math.round((Date.parse(from) - Date.parse(d)) / 864e5); d = addDaysISO(d, Math.ceil(gap / step) * step); }
  for (; d <= end; d = addDaysISO(d, step)) out.push(d);
  return out;
}

export async function listEvents(): Promise<EventRow[]> {
  return sql<EventRow[]>`
    select id, to_char(day,'YYYY-MM-DD') as day, time, title_sl, title_en, body_sl, body_en, repeat,
           to_char(until,'YYYY-MM-DD') as until, image_v, (image is not null) as has_image, highlighted
    from events where kind <> 'club' order by day, time, id`;
}

/** The starred event for the home page (Marc, 16 Dec 2026): its next date from today on, or null (then the section is hidden). */
export type Highlight = EventRow & { date: string };
export async function getHighlight(today: string): Promise<Highlight | null> {
  const rows = await sql<EventRow[]>`
    select id, to_char(day,'YYYY-MM-DD') as day, time, title_sl, title_en, body_sl, body_en, repeat,
           to_char(until,'YYYY-MM-DD') as until, image_v, (image is not null) as has_image, highlighted
    from events where highlighted and kind <> 'club' order by id desc limit 1`;
  const e = rows[0];
  if (!e) return null;
  const next = occurrences(e, today, addDaysISO(today, 400))[0];
  return next ? { ...e, date: next } : null;
}
/** Kept between requests; any admin save clears it ("site"). Keyed by day, so a past date drops off by itself. */
export const getHighlightCached = unstable_cache(async (today: string) => getHighlight(today), ["highlight-event"], { tags: ["site"], revalidate: 3600 });

/** The Book of the Month for the month `date` falls in (default: this month), or null if none is set. */
export async function getBookOfMonth(date = nowInLjubljana().date): Promise<BookOfMonth | null> {
  const [r] = await sql<(Omit<BookOfMonth, "product"> & { product: BookOfMonth["product"] })[]>`
    select to_char(b.month,'YYYY-MM-DD') as month, b.why_sl, b.why_en, b.club_time,
           case when p.id is null then null else json_build_object('id', p.id, 'slug', p.slug, 'title', p.title, 'author', p.author,
             'price_cents', p.price_cents, 'image_url', p.image_url, 'lang', p.lang) end as product
    from book_of_month b left join products p on p.id = b.product_id
    where b.month = ${monthStart(date)}::date`;
  return r && r.product ? r : null;
}

/** This month's book for the public home page, kept between requests (Neon transfer); admin saves clear it ("site"). */
export const getBookOfMonthCached = unstable_cache(async (month: string) => getBookOfMonth(month), ["book-of-month"], { tags: ["site", "products"], revalidate: 21600 });

/** What the admin should be reminded of: a month (this one, or next once this month's club day has come) with no book yet. */
export async function bookReminder(): Promise<"this" | "next" | null> {
  const today = nowInLjubljana().date;
  if (!(await getBookOfMonth(today))) return "this";
  if (today >= firstMonday(today) && !(await getBookOfMonth(addMonths(today, 1)))) return "next";
  return null;
}
