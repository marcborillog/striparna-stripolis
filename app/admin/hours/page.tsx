import { adict } from "@/lib/admin-i18n";
import { nowInLjubljana } from "@/lib/format";
import { getClosures, getHours } from "@/lib/data";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { addClosure, removeClosure, saveHours } from "../actions";

export const dynamic = "force-dynamic";

export default async function HoursPage() {
  const lang = await adminLang();
  const A = adict(lang);
  const a = A.hrs;
  const now = nowInLjubljana();
  const [hours, closures] = await Promise.all([getHours(), getClosures(now.date)]);
  return (
    <AdminShell active="hours">
      <h1>{a.title}</h1>
      <p className="lead">{a.hint} <a href={`/${lang}/visit`} target="_blank" rel="noreferrer">↗</a></p>
      <form action={saveHours}>
        <div className="week">
          {hours.map(h => (
            <div key={h.dow} className={`day ${h.dow === now.dow ? "today" : ""}`}>
              <h3>{A.days[h.dow]}</h3>
              <label className="chk"><input type="checkbox" name={`open${h.dow}`} defaultChecked={h.is_open} />{a.open}</label>
              <label className="small">{a.from}<input className="ainput" type="time" name={`opens${h.dow}`} defaultValue={h.opens} /></label>
              <label className="small">{a.to}<input className="ainput" type="time" name={`closes${h.dow}`} defaultValue={h.closes} /></label>
              <label className="small">{a.who}<input className="ainput" name={`staff${h.dow}`} defaultValue={h.staff} list="staff" /></label>
            </div>
          ))}
        </div>
        <datalist id="staff"><option value="Izar" /><option value="Marc" /></datalist>
        <button className="btn pink" style={{ marginTop: 16 }}>{a.save}</button>
      </form>
      <div className="box" style={{ marginTop: 28, maxWidth: 640 }}>
        <h2>{a.closures}</h2>
        <form action={addClosure} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          <input className="ainput" type="date" name="day" required style={{ width: "auto" }} />
          <input className="ainput" name="note" placeholder={a.note} style={{ flex: 1, minWidth: 160 }} />
          <button className="sbtn dark">+ {a.add}</button>
        </form>
        {closures.map(c => (
          <div className="li" key={c.day}>
            <span className="grow">{c.day.split("-").reverse().join(". ")} {c.note && <span className="muted">· {c.note}</span>}</span>
            <form action={removeClosure}><input type="hidden" name="day" value={c.day} /><button className="sbtn">×</button></form>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
