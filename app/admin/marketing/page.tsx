import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { addDaysISO, nowInLjubljana } from "@/lib/format";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { euro } from "@/lib/format";
import { addCampaign, addPost, cyclePost, deleteCampaign, deletePost, fillCampaign, generateIdeas, saveAnnouncement } from "../actions";

export const dynamic = "force-dynamic";

export default async function Marketing() {
  const lang = await adminLang();
  const A = adict(lang);
  const a = A.mkt;
  const sl = lang === "sl";
  const now = nowInLjubljana();
  const monday = addDaysISO(now.date, -now.dow);
  const days = Array.from({ length: 14 }, (_, i) => addDaysISO(monday, i));
  type Camp = { id: number; name: string; goal: string; starts: string; ends: string | null; total: number; ready: number; posted: number; sold: number; revenue: number;
    next: { day: string; channel: string; text: string; status: string }[] };
  const [camps, posts, subs, [ann]] = await Promise.all([
    sql<Camp[]>`select c.id, c.name, c.goal, to_char(c.starts,'DD. MM.') as starts, to_char(c.ends,'DD. MM.') as ends,
        (select count(*) from posts where campaign_id = c.id)::int as total,
        (select count(*) from posts where campaign_id = c.id and status = 'ready')::int as ready,
        (select count(*) from posts where campaign_id = c.id and status = 'posted')::int as posted,
        coalesce((select sum(oi.qty) from order_items oi join orders o on o.id = oi.order_id
           where o.created_at >= c.starts and (c.ends is null or o.created_at < c.ends + 1) and o.status not in ('cancelled','pending_payment')), 0)::int as sold,
        coalesce((select sum(oi.qty * oi.price_cents) from order_items oi join orders o on o.id = oi.order_id
           where o.created_at >= c.starts and (c.ends is null or o.created_at < c.ends + 1) and o.status not in ('cancelled','pending_payment')), 0)::int as revenue,
        coalesce((select json_agg(x) from (select to_char(day,'DD. MM.') as day, channel, text, status from posts
           where campaign_id = c.id and status <> 'posted' order by posts.day, posts.id limit 4) x), '[]') as next
      from campaigns c order by c.starts desc, c.id desc`,
    sql<{ id: number; day: string; channel: string; text: string; status: string }[]>`
      select id, to_char(day,'YYYY-MM-DD') as day, channel, text, status from posts where day between ${days[0]} and ${days[13]} order by id`,
    sql<{ email: string; lang: string; comics: boolean; events: boolean; kids: boolean }[]>`select email, lang, comics, events, kids from subscribers order by created_at desc`,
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
            {subs.length > 0 && <p className="small">SL {subs.filter(s => s.lang === "sl").length} · EN {subs.filter(s => s.lang === "en").length} · comics {subs.filter(s => s.comics).length} · kids {subs.filter(s => s.kids).length} · events {subs.filter(s => s.events).length}</p>}
            {subs.length > 0 && <label className="small">{a.copy}<textarea className="ainput mail" readOnly defaultValue={subs.map(s => s.email).join(", ")} style={{ minHeight: 80 }} /></label>}
          </div>
        </div>
      </div>

      <h2 style={{ margin: "10px 0 12px" }}>{sl ? "Kampanje" : "Campaigns"}</h2>
      {camps.map(c => (
        <div className="box" key={c.id}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
            <h3 style={{ margin: 0 }}>{c.name} <span className="muted small">· {c.starts}{c.ends ? `–${c.ends}` : ""}</span></h3>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <form action={fillCampaign}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="every" value="1" /><button className="sbtn">{sl ? "+ objave iz zaloge" : "+ posts from stock"}</button></form>
              <form action={deleteCampaign}><input type="hidden" name="id" value={c.id} /><button className="sbtn" title={sl ? "Izbriše kampanjo in neobjavljene ideje" : "Deletes the campaign and unposted ideas"}>×</button></form>
            </div>
          </div>
          {c.goal && <p className="muted small" style={{ margin: "6px 0 0" }}>{c.goal}</p>}
          <div className="kpis" style={{ margin: "12px 0" }}>
            <div className="kpi"><b>{c.posted}/{c.total}</b><span>{sl ? "objavljenih" : "posted"}{c.ready ? ` · ${c.ready} ${sl ? "pripravljenih" : "ready"}` : ""}</span></div>
            <div className="kpi"><b>{c.sold}</b><span>{sl ? "prodanih izvodov v tem času" : "copies sold in this period"}</span></div>
            <div className="kpi"><b>{euro(c.revenue, lang).replace(/[.,]00/, "")}</b><span>{sl ? "prihodek v tem času" : "revenue in this period"}</span></div>
          </div>
          {c.next.map((p, i) => (
            <div className="li" key={i} style={{ alignItems: "start" }}>
              <span className="muted small" style={{ minWidth: 48 }}>{p.day}</span>
              <span className="tag">{p.channel}</span>
              <span className="grow small" style={{ whiteSpace: "pre-line" }}>{p.text}</span>
            </div>
          ))}
        </div>
      ))}
      <form action={addCampaign} className="box frm">
        <h3>{sl ? "Nova kampanja" : "New campaign"}</h3>
        <div className="row">
          <label>{sl ? "Ime" : "Name"}<input className="ainput" name="name" required defaultValue={camps.length ? "" : (sl ? "Prodaj, kar je na polici" : "Sell what's on the shelf")} /></label>
          <label>{sl ? "Začetek" : "Start"}<input className="ainput" type="date" name="starts" defaultValue={now.date} /></label>
          <label>{sl ? "Konec" : "End"}<input className="ainput" type="date" name="ends" defaultValue={addDaysISO(now.date, 42)} /></label>
        </div>
        <label>{sl ? "Cilj" : "Goal"}<input className="ainput" name="goal" defaultValue={camps.length ? "" : (sl ? "Prodati obstoječo zalogo, da zberemo denar za prva naročila pri Gardnersu." : "Sell existing stock to fund the first Gardners orders.")} /></label>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 400 }}><input type="checkbox" name="fill" defaultChecked /> {sl ? "Takoj pripravi po eno objavo za vsak naslov na polici (Izarjev citat, cena, zaloga)" : "Draft one post per title on the shelf right away (Izar's quote, price, stock)"}</label>
        <label>{sl ? "Objava vsakih … dni" : "A post every … days"}<input className="ainput" type="number" name="every" min={1} max={7} defaultValue={1} style={{ maxWidth: 100 }} /></label>
        <button className="sbtn dark" style={{ justifySelf: "start" }}>+ {sl ? "Ustvari kampanjo" : "Create campaign"}</button>
      </form>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap", margin: "10px 0 14px" }}>
        <h2 style={{ margin: 0 }}>{a.cal}</h2>
        <form action={generateIdeas}><input type="hidden" name="lang" value={lang} /><button className="sbtn">{a.gen}</button></form>
      </div>
      <p className="muted small">{lang === "sl" ? "Klik na objavo: ideja → pripravljeno → objavljeno." : "Click a post: idea → ready → posted."}</p>
      <div className="cal">
        {days.map(d => (
          <div key={d} className={`day ${d === now.date ? "today" : ""}`}>
            <b className="small">{A.daysShort[(days.indexOf(d)) % 7]} {Number(d.slice(8))}.</b>
            {posts.filter(p => p.day === d).map(p => (
              <div key={p.id} style={{ display: "grid", gap: 2 }}>
                <form action={cyclePost}><input type="hidden" name="id" value={p.id} />
                  <button className={`post ${p.status}`} title={a.st[p.status]}><b>{p.channel} · {a.st[p.status]}</b>{p.text.split("\n")[0]}</button>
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
