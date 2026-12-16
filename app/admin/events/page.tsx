import Link from "next/link";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { addDaysISO, nowInLjubljana } from "@/lib/format";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { EventPhoto } from "@/components/EventPhoto";
import { deleteEvent, saveBookOfMonth, saveEvent } from "../actions";
import { addMonths, firstMonday, getBookOfMonth, listEvents, monthStart, occurrences, type BookOfMonth, type EventRow } from "@/lib/events";

export const dynamic = "force-dynamic";

type A = ReturnType<typeof adict>["ev"];
const row = { display: "flex", gap: 8, flexWrap: "wrap" } as const;
const field = (basis: number) => ({ flex: `1 1 ${basis}px` });

function EventForm({ a, e }: { a: A; e?: EventRow }) {
  return (
    <form action={saveEvent} style={{ display: "grid", gap: 8 }}>
      {e && <input type="hidden" name="id" value={e.id} />}
      <div style={row}>
        <label className="small" style={field(150)}>{a.day}<input className="ainput" type="date" name="day" required defaultValue={e?.day} /></label>
        <label className="small" style={field(110)}>{a.time}<input className="ainput" name="time" placeholder="19:00" defaultValue={e?.time} /></label>
        <label className="small" style={field(200)}>{a.repeat}
          <select className="ainput" name="repeat" defaultValue={e?.repeat ?? ""}>
            <option value="">{a.once}</option><option value="weekly">{a.weekly}</option>
            <option value="biweekly">{a.biweekly}</option><option value="monthly">{a.monthly}</option>
          </select>
        </label>
        <label className="small" style={field(150)}>{a.until}<input className="ainput" type="date" name="until" defaultValue={e?.until ?? ""} /></label>
      </div>
      <div style={row}>
        <label className="small" style={field(220)}>{a.titleSl}<input className="ainput" name="title_sl" defaultValue={e?.title_sl} /></label>
        <label className="small" style={field(220)}>{a.titleEn}<input className="ainput" name="title_en" defaultValue={e?.title_en} /></label>
      </div>
      <div style={row}>
        <label className="small" style={field(220)}>{a.bodySl}<textarea className="ainput" name="body_sl" defaultValue={e?.body_sl} style={{ minHeight: 80 }} /></label>
        <label className="small" style={field(220)}>{a.bodyEn}<textarea className="ainput" name="body_en" defaultValue={e?.body_en} style={{ minHeight: 80 }} /></label>
      </div>
      <label className="chk small" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" name="highlighted" defaultChecked={e?.highlighted} />
        <span>★ <b>{a.star}</b> · <span className="muted">{a.starHint}</span></span>
      </label>
      <div style={{ ...row, alignItems: "center", gap: 12 }}>
        <EventPhoto label={a.photo} has={e?.has_image} />
        <button className="sbtn dark">{e ? a.save : `+ ${a.add}`}</button>
        <span className="small muted">{a.need}</span>
      </div>
    </form>
  );
}

function BookForm({ a, month, label, b }: { a: A; month: string; label: string; b: BookOfMonth | null }) {
  const current = b?.product ? `${b.product.title} · ${b.product.author} [#${b.product.id}]` : "";
  return (
    <form action={saveBookOfMonth} className="box" style={{ display: "grid", gap: 8, margin: 0 }}>
      <input type="hidden" name="month" value={month} />
      <h3 style={{ margin: 0 }}>{label}</h3>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        {b?.product?.image_url
          ? <img src={b.product.image_url} alt="" width={54} style={{ height: "auto", borderRadius: 2 }} />
          : <span style={{ width: 54, height: 76, background: "var(--line)", borderRadius: 2, flex: "none" }} />}
        <span className="small">{b?.product ? <b>{b.product.title}</b> : <span className="muted">{a.noBook}</span>}</span>
      </div>
      <label className="small">{a.bookPick}<input className="ainput" name="product" list="books" required defaultValue={current} autoComplete="off" /></label>
      <label className="small">{a.whySl}<textarea className="ainput" name="why_sl" defaultValue={b?.why_sl ?? ""} style={{ minHeight: 70 }} /></label>
      <label className="small">{a.whyEn}<textarea className="ainput" name="why_en" defaultValue={b?.why_en ?? ""} style={{ minHeight: 70 }} /></label>
      <span className="small muted">{a.whyHint}</span>
      <div style={{ ...row, alignItems: "end" }}>
        <label className="small" style={{ width: 130 }}>{a.clubTime}<input className="ainput" name="club_time" defaultValue={b?.club_time ?? "19:00"} /></label>
        <button className="sbtn dark">{a.saveBook}</button>
      </div>
    </form>
  );
}

function EventItem({ a, e, sl }: { a: A; e: EventRow; sl: boolean }) {
  const reps: Record<string, string> = { "": a.once, weekly: a.weekly, biweekly: a.biweekly, monthly: a.monthly };
  return (
    <div className="li" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
      {e.has_image
        ? <img src={`/img/e/${e.id}?v=${e.image_v}`} alt="" width={56} height={56} style={{ objectFit: "cover", borderRadius: 4 }} />
        : <span style={{ width: 56, height: 56, borderRadius: 4, background: "var(--line)" }} />}
      <div className="grow">
        <b>{e.highlighted && <span title={a.star} style={{ color: "#c79100" }}>★ </span>}{sl ? e.title_sl || e.title_en : e.title_en || e.title_sl}</b>
        <div className="small muted">{e.day.split("-").reverse().join(". ")}{e.time ? ` · ${e.time}` : ""} · {reps[e.repeat]}{e.until ? ` → ${e.until.split("-").reverse().join(". ")}` : ""}</div>
        <details style={{ marginTop: 6 }}>
          <summary className="small" style={{ cursor: "pointer" }}>{a.edit}</summary>
          <div style={{ marginTop: 8 }}><EventForm a={a} e={e} /></div>
        </details>
      </div>
      <form action={deleteEvent}><input type="hidden" name="id" value={e.id} /><button className="small muted" style={{ border: 0, background: "none", cursor: "pointer" }}>× {a.del}</button></form>
    </div>
  );
}

export default async function Events({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const lang = await adminLang();
  const A = adict(lang);
  const a = A.ev;
  const sl = lang === "sl";
  const today = nowInLjubljana().date;
  const asked = (await searchParams).m;
  const month = /^\d{4}-\d{2}$/.test(asked ?? "") ? `${asked}-01` : monthStart(today);
  const thisMonth = monthStart(today), nextMonth = addMonths(today, 1);

  const [events, books, bThis, bNext, bShown] = await Promise.all([
    listEvents(),
    sql<{ v: string }[]>`select title || ' · ' || author || ' [#' || id || ']' as v from products where stock > 0 order by title`,
    getBookOfMonth(thisMonth), getBookOfMonth(nextMonth), getBookOfMonth(month),
  ]);

  // Calendar grid: Monday of the first week to Sunday of the last week of the month.
  const firstDow = (new Date(month + "T12:00:00Z").getUTCDay() + 6) % 7;
  const gridStart = addDaysISO(month, -firstDow);
  const lastDay = addDaysISO(addMonths(month, 1), -1);
  const lastDow = (new Date(lastDay + "T12:00:00Z").getUTCDay() + 6) % 7;
  const gridEnd = addDaysISO(lastDay, 6 - lastDow);
  const days: string[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDaysISO(d, 1)) days.push(d);
  const onDay = new Map<string, { time: string; title: string; club?: boolean }[]>();
  for (const e of events) for (const d of occurrences(e, gridStart, gridEnd)) {
    onDay.set(d, [...(onDay.get(d) ?? []), { time: e.time, title: sl ? e.title_sl || e.title_en : e.title_en || e.title_sl }]);
  }
  for (const m of [addMonths(month, -1), month, addMonths(month, 1)]) {
    const club = firstMonday(m);
    if (club < gridStart || club > gridEnd) continue;
    const b = m === month ? bShown : await getBookOfMonth(m);
    onDay.set(club, [{ time: b?.club_time ?? "19:00", title: `${a.club}${b?.product ? `: ${b.product.title}` : ""}`, club: true }, ...(onDay.get(club) ?? [])]);
  }
  for (const v of onDay.values()) v.sort((x, y) => (x.club ? -1 : y.club ? 1 : x.time.localeCompare(y.time)));

  const monthName = new Date(month + "T12:00:00Z").toLocaleDateString(sl ? "sl-SI" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const upcoming = events.filter(e => e.repeat ? !e.until || e.until >= today : e.day >= today);
  const past = events.filter(e => !upcoming.includes(e)).reverse().slice(0, 10);

  return (
    <AdminShell active="events">
      <h1>{a.title}</h1>
      <p className="muted" style={{ margin: "6px 0 16px" }}>{a.hint}</p>
      <datalist id="books">{books.map(b => <option key={b.v} value={b.v} />)}</datalist>

      <div style={{ ...row, gap: 10, marginBottom: 12 }}>
        <details className="box" style={{ flex: "1 1 100%", margin: 0 }}>
          <summary className="sbtn dark" style={{ display: "inline-flex" }}>+ {a.add}</summary>
          <div style={{ marginTop: 14 }}><EventForm a={a} /></div>
        </details>
        <details className="box" style={{ flex: "1 1 100%", margin: 0 }} open={!bThis}>
          <summary className="sbtn" style={{ display: "inline-flex" }}>★ {a.book}</summary>
          <p className="small muted" style={{ margin: "12px 0" }}>{a.bookHint}</p>
          <div className="cols2">
            <BookForm a={a} month={thisMonth} label={`${a.thisMonth} · ${new Date(thisMonth + "T12:00:00Z").toLocaleDateString(sl ? "sl-SI" : "en-GB", { month: "long", timeZone: "UTC" })}`} b={bThis} />
            <BookForm a={a} month={nextMonth} label={`${a.nextMonth} · ${new Date(nextMonth + "T12:00:00Z").toLocaleDateString(sl ? "sl-SI" : "en-GB", { month: "long", timeZone: "UTC" })}`} b={bNext} />
          </div>
        </details>
      </div>

      <div className="box">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          <Link className="sbtn" href={`/admin/events?m=${addMonths(month, -1).slice(0, 7)}`}>{a.prev}</Link>
          <h2 style={{ margin: 0, textTransform: "capitalize" }}>{monthName}</h2>
          <Link className="sbtn" href={`/admin/events?m=${addMonths(month, 1).slice(0, 7)}`}>{a.next}</Link>
        </div>
        <div className="cal evcal">
          {A.daysShort.map(d => <div key={d} className="small muted evhead">{d}</div>)}
          {days.map(d => (
            <div key={d} className={`day${d === today ? " today" : ""}`} style={{ opacity: d.slice(0, 7) === month.slice(0, 7) ? 1 : 0.4 }}>
              <b className="small">{Number(d.slice(8))}</b>
              {(onDay.get(d) ?? []).map((x, i) => (
                <span key={i} className={`post${x.club ? " ready" : ""}`} style={{ cursor: "default" }}>
                  {x.time && <b>{x.time}</b>}{x.title}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="box">
        <h3>{a.list}</h3>
        {upcoming.length ? upcoming.map(e => <EventItem key={e.id} a={a} e={e} sl={sl} />) : <p className="small muted">{a.none}</p>}
      </div>
      {past.length > 0 && (
        <details className="box">
          <summary>{a.past}</summary>
          {past.map(e => <EventItem key={e.id} a={a} e={e} sl={sl} />)}
        </details>
      )}
    </AdminShell>
  );
}
