import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { addTask, deleteTask, toggleTask } from "../actions";

export const dynamic = "force-dynamic";

export default async function Tasks() {
  const lang = await adminLang();
  const a = adict(lang).tsk;
  const tasks = await sql<{ id: number; text: string; area: string; done: boolean }[]>`select id, text, area, done from tasks order by done, id`;
  const areas = [...new Set(tasks.map(t => t.area))];
  return (
    <AdminShell active="tasks">
      <h1>{a.title}</h1>
      <form action={addTask} style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "16px 0 22px" }}>
        <input className="ainput" name="text" placeholder={a.placeholder} required style={{ flex: "3 1 260px" }} />
        <input className="ainput" name="area" placeholder={a.area} list="areas" style={{ flex: "1 1 140px" }} />
        <datalist id="areas">{areas.map(x => <option key={x} value={x} />)}</datalist>
        <button className="sbtn dark">+ {a.add}</button>
      </form>
      <div className="cols2">
        {areas.map(area => (
          <div className="box" key={area}>
            <h3>{area}</h3>
            {tasks.filter(t => t.area === area).map(t => (
              <div className="li" key={t.id} style={{ opacity: t.done ? 0.5 : 1 }}>
                <form action={toggleTask}><input type="hidden" name="id" value={t.id} /><button className="sbtn" aria-pressed={t.done} aria-label={a.done} style={{ width: 36, padding: 0, justifyContent: "center" }}>{t.done ? "✓" : ""}</button></form>
                <span className="grow" style={{ textDecoration: t.done ? "line-through" : "none" }}>{t.text}</span>
                <form action={deleteTask}><input type="hidden" name="id" value={t.id} /><button className="small muted" style={{ border: 0, background: "none", cursor: "pointer" }} aria-label={a.del}>×</button></form>
              </div>
            ))}
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
