import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { nowInLjubljana } from "@/lib/format";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { EventPhoto } from "@/components/EventPhoto";
import { deleteEvent, saveEvent } from "../actions";
import { clubNeeded } from "@/lib/events";

export const dynamic = "force-dynamic";

type Ev = {
  id: number; day: string; shown: string; dow: number; time: string; title_sl: string; title_en: string;
  body_sl: string; body_en: string; weekly: boolean; kind: string; product: string | null; until: string | null; until_shown: string | null; image_v: number; has_image: boolean;
};
type A = ReturnType<typeof adict>["ev"];

function EventForm({ a, e, club }: { a: A; e?: Ev; club?: boolean }) {
  const isClub = club || e?.kind === "club";
  return (
    <form action={saveEvent} style={{ display: "grid", gap: 8 }}>
      {e && <input type="hidden" name="id" value={e.id} />}
      {isClub && <input type="hidden" name="club" value="on" />}
      {isClub && (
        <label className="small">{a.clubPick}
          <input className="ainput" name="product" list="books" required defaultValue={e?.product ?? ""} autoComplete="off" />
        </label>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <label className="small" style={{ flex: "1 1 150px" }}>{a.day}<input className="ainput" type="date" name="day" required defaultValue={e?.day} /></label>
        <label className="small" style={{ flex: "1 1 110px" }}>{a.time}<input className="ainput" name="time" placeholder="19:00" defaultValue={e?.time} /></label>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <label className="small" style={{ flex: "1 1 220px" }}>{a.titleSl}<input className="ainput" name="title_sl" defaultValue={e?.title_sl} /></label>
        <label className="small" style={{ flex: "1 1 220px" }}>{a.titleEn}<input className="ainput" name="title_en" defaultValue={e?.title_en} /></label>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <label className="small" style={{ flex: "1 1 220px" }}>{a.bodySl}<textarea className="ainput" name="body_sl" defaultValue={e?.body_sl} style={{ minHeight: 80 }} /></label>
        <label className="small" style={{ flex: "1 1 220px" }}>{a.bodyEn}<textarea className="ainput" name="body_en" defaultValue={e?.body_en} style={{ minHeight: 80 }} /></label>
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        {!isClub && <label className="small" style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" name="weekly" defaultChecked={e?.weekly} /> {a.weekly}</label>}
        {!isClub && <label className="small" style={{ display: "flex", gap: 6, alignItems: "center" }}>{a.until}<input className="ainput" type="date" name="until" defaultValue={e?.until ?? ""} style={{ width: "auto" }} /></label>}
        <EventPhoto label={a.photo} has={e?.has_image} />
        <button className="sbtn dark">{e ? a.save : `+ ${a.add}`}</button>
      </div>
      <span className="small muted">{a.need}</span>
    </form>
  );
}

function Row({ a, e, sl, label }: { a: A; e: Ev; sl: boolean; label: string }) {
  const title = (sl ? e.title_sl || e.title_en : e.title_en || e.title_sl);
  return (
    <div className="li" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
      {e.has_image
        ? <img src={`/img/e/${e.id}?v=${e.image_v}`} alt="" width={56} height={56} style={{ objectFit: "cover", borderRadius: 4 }} />
        : <span style={{ width: 56, height: 56, borderRadius: 4, background: "var(--line)" }} />}
      <div className="grow">
        <b>{title}</b>
        {e.product && <div className="small">{e.product.replace(/ \[#\d+\]$/, "")}</div>}
        <div className="small muted">{label}{e.time ? ` · ${e.time}` : ""}{e.until_shown ? ` · → ${e.until_shown}` : ""}</div>
        <div className="small muted">{e.title_sl ? "SL ✓" : "SL —"} · {e.title_en ? "EN ✓" : "EN —"}</div>
        <details style={{ marginTop: 6 }}>
          <summary className="small" style={{ cursor: "pointer" }}>{a.edit}</summary>
          <div style={{ marginTop: 8 }}><EventForm a={a} e={e} /></div>
        </details>
      </div>
      <form action={deleteEvent}><input type="hidden" name="id" value={e.id} /><button className="small muted" style={{ border: 0, background: "none", cursor: "pointer" }} aria-label={a.del}>× {a.del}</button></form>
    </div>
  );
}

export default async function Events() {
  const lang = await adminLang();
  const A = adict(lang);
  const a = A.ev;
  const sl = lang === "sl";
  const today = nowInLjubljana().date;
  const events = await sql<Ev[]>`
    select id, to_char(day,'YYYY-MM-DD') as day, to_char(day,'DD. MM. YYYY') as shown, (extract(isodow from day)::int - 1) as dow, time,
           title_sl, title_en, body_sl, body_en, weekly, to_char(until,'YYYY-MM-DD') as until, to_char(until,'DD. MM.') as until_shown,
           image_v, (image is not null) as has_image, kind,
           (select p.title || ' · ' || p.author || ' [#' || p.id || ']' from products p where p.id = events.product_id) as product
    from events order by day, time, id`;
  const [books, needClub] = await Promise.all([
    sql<{ v: string }[]>`select title || ' · ' || author || ' [#' || id || ']' as v from products where stock > 0 order by title`,
    clubNeeded(),
  ]);
  const clubs = events.filter(e => e.kind === "club" && e.day >= today);
  const special = events.filter(e => e.kind !== "club" && !e.weekly && e.day >= today);
  const weekly = events.filter(e => e.weekly && (!e.until || e.until >= today));
  const past = events.filter(e => !special.includes(e) && !weekly.includes(e) && !clubs.includes(e)).reverse().slice(0, 10);
  return (
    <AdminShell active="events">
      <h1>{a.title}</h1>
      <p className="muted" style={{ margin: "6px 0 16px" }}>{a.hint}</p>
      <datalist id="books">{books.map(b => <option key={b.v} value={b.v} />)}</datalist>
      {needClub && <p className="box" style={{ borderColor: "var(--strong)" }}><b>{a.remind}</b></p>}
      <div className="box"><EventForm a={a} /></div>
      <div className="box">
        <h3>{a.clubTitle}</h3>
        <p className="small muted" style={{ marginBottom: 10 }}>{a.clubHint}</p>
        {clubs.map(e => <Row key={e.id} a={a} e={e} sl={sl} label={e.shown} />)}
        <details open={needClub}>
          <summary className="small" style={{ cursor: "pointer" }}>+ {a.club}</summary>
          <div style={{ marginTop: 8 }}><EventForm a={a} club /></div>
        </details>
      </div>
      <div className="cols2">
        <div className="box">
          <h3>{a.special}</h3>
          {special.length ? special.map(e => <Row key={e.id} a={a} e={e} sl={sl} label={e.shown} />) : <p className="small muted">{a.none}</p>}
        </div>
        <div className="box">
          <h3>{a.recurring}</h3>
          {weekly.length ? weekly.map(e => <Row key={e.id} a={a} e={e} sl={sl} label={a.every(e.dow)} />) : <p className="small muted">{a.none}</p>}
        </div>
      </div>
      {past.length > 0 && (
        <details className="box">
          <summary>{a.past}</summary>
          {past.map(e => <Row key={e.id} a={a} e={e} sl={sl} label={e.shown} />)}
        </details>
      )}
    </AdminShell>
  );
}
