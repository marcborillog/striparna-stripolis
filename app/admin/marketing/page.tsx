import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { addDaysISO, nowInLjubljana } from "@/lib/format";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { addPost, cyclePost, deletePost, generateIdeas, saveAnnouncement } from "../actions";

export const dynamic = "force-dynamic";

export default async function Marketing() {
  const lang = await adminLang();
  const A = adict(lang);
  const a = A.mkt;
  const now = nowInLjubljana();
  const monday = addDaysISO(now.date, -now.dow);
  const days = Array.from({ length: 14 }, (_, i) => addDaysISO(monday, i));
  const [posts, subs, [ann]] = await Promise.all([
    sql<{ id: number; day: string; channel: string; text: string; status: string }[]>`
      select id, to_char(day,'YYYY-MM-DD') as day, channel, text, status from posts where day between ${days[0]} and ${days[13]} order by id`,
    sql<{ email: string; lang: string }[]>`select email, lang from subscribers order by created_at desc`,
    sql<{ value: { sl?: string; en?: string } }[]>`select value from settings where key = 'announcement'`,
  ]);
  return (
    <AdminShell active="marketing">
      <h1>{a.title}</h1>
      <div className="cols2" style={{ marginTop: 16 }}>
        <div className="box">
          <h2>{a.plan}</h2>
          <ol style={{ paddingLeft: 20, margin: 0 }}>{a.strategy.map((s, i) => <li key={i} style={{ marginBottom: 8 }}>{s}</li>)}</ol>
        </div>
        <div>
          <form action={saveAnnouncement} className="box frm">
            <h2>{a.ann}</h2>
            <label>SL<input className="ainput" name="sl" defaultValue={ann?.value?.sl || ""} /></label>
            <label>EN<input className="ainput" name="en" defaultValue={ann?.value?.en || ""} /></label>
            <button className="sbtn dark" style={{ justifySelf: "start" }}>{a.save}</button>
          </form>
          <div className="box">
            <h2>{a.subs}: {subs.length}</h2>
            {subs.length > 0 && <label className="small">{a.copy}<textarea className="ainput mail" readOnly defaultValue={subs.map(s => s.email).join(", ")} style={{ minHeight: 80 }} /></label>}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap", margin: "10px 0 14px" }}>
        <h2 style={{ margin: 0 }}>{a.cal}</h2>
        <form action={generateIdeas}><input type="hidden" name="lang" value={lang} /><button className="sbtn">✨ {a.gen}</button></form>
      </div>
      <p className="muted small">{lang === "sl" ? "Klik na objavo: ideja → pripravljeno → objavljeno." : "Click a post: idea → ready → posted."}</p>
      <div className="cal">
        {days.map(d => (
          <div key={d} className={`day ${d === now.date ? "today" : ""}`}>
            <b className="small">{A.daysShort[(days.indexOf(d)) % 7]} {Number(d.slice(8))}.</b>
            {posts.filter(p => p.day === d).map(p => (
              <div key={p.id} style={{ display: "grid", gap: 2 }}>
                <form action={cyclePost}><input type="hidden" name="id" value={p.id} />
                  <button className={`post ${p.status}`} title={a.st[p.status]}><b>{p.channel} · {a.st[p.status]}</b>{p.text}</button>
                </form>
                <form action={deletePost} style={{ textAlign: "right" }}><input type="hidden" name="id" value={p.id} /><button className="small muted" style={{ border: 0, background: "none", cursor: "pointer" }} aria-label="×">×</button></form>
              </div>
            ))}
          </div>
        ))}
      </div>

      <form action={addPost} className="box frm" style={{ marginTop: 18 }}>
        <h2>{a.add}</h2>
        <div className="row">
          <label>{a.day}<input className="ainput" type="date" name="day" defaultValue={now.date} required /></label>
          <label>{a.channel}<select className="ainput" name="channel"><option>Instagram</option><option>Facebook</option><option>Stories</option><option>E-novice</option></select></label>
        </div>
        <label>{a.text}<textarea className="ainput" name="text" required /></label>
        <button className="sbtn dark" style={{ justifySelf: "start" }}>+ {a.add}</button>
      </form>
    </AdminShell>
  );
}
