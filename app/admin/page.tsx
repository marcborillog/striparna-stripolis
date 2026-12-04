import Link from "next/link";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import { addDaysISO, dowOfISO, euro, nowInLjubljana } from "@/lib/format";
import { getClosures, getHours } from "@/lib/data";
import { AdminShell, adminLang } from "@/components/AdminShell";
import { addClosure, removeClosure } from "./actions";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const lang = await adminLang();
  const a = adict(lang);
  const now = nowInLjubljana();
  const [hours, closures] = await Promise.all([getHours(), getClosures(now.date)]);
  const [orders, requests, low, posts, tasks, [value]] = await Promise.all([
    sql<{ id: number; name: string; status: string }[]>`select id, name, status from orders where status in ('new','paid') order by id`,
    sql<{ id: number }[]>`select id from requests where status = 'open'`,
    sql<{ id: number }[]>`select id from products where stock < min_stock and on_order = 0`,
    sql<{ id: number; day: string; channel: string; text: string; status: string }[]>`
      select id, to_char(day,'YYYY-MM-DD') as day, channel, text, status from posts where day >= ${now.date} and status <> 'posted' order by day limit 6`,
    sql<{ id: number; text: string; area: string }[]>`select id, text, area from tasks where not done order by id limit 6`,
    sql<{ v: number }[]>`select coalesce(sum(price_cents * stock), 0)::int as v from products`,
  ]);

  const todayH = hours.find(h => h.dow === now.dow);
  const closedToday = closures.some(c => c.day === now.date);
  const todayPost = posts.find(p => p.day === now.date);
  const next: [string, string] | null =
    orders[0] ? [a.steps.order(orders[0].id, orders[0].name), "/admin/orders"]
    : requests.length ? [a.steps.request(requests.length), "/admin/supply"]
    : low.length ? [a.steps.low(low.length), "/admin/supply"]
    : todayPost ? [a.steps.post(todayPost.text), "/admin/marketing"]
    : tasks[0] ? [tasks[0].text, "/admin/tasks"] : null;

  return (
    <AdminShell active="">
      <h1>{a.hi(todayH?.is_open && !closedToday ? todayH.staff : "")}</h1>
      <div className="next">
        <span className="bubble">{a.next}</span>
        <span className="txt">{next ? next[0] : a.nothing}</span>
        {next && <Link className="btn" href={next[1]}>{a.open} →</Link>}
      </div>

      <div className="kpis">
        <Link className="kpi" href="/admin/orders"><b className={orders.length ? "hot" : ""}>{orders.length}</b><span>{a.kpi.orders}</span></Link>
        <Link className="kpi" href="/admin/supply"><b className={low.length ? "hot" : ""}>{low.length}</b><span>{a.kpi.low}</span></Link>
        <Link className="kpi" href="/admin/supply"><b>{requests.length}</b><span>{a.kpi.requests}</span></Link>
        <Link className="kpi" href="/admin/tasks"><b>{tasks.length}</b><span>{a.kpi.tasks}</span></Link>
        <Link className="kpi" href="/admin/inventory"><b>{euro(value.v, lang).replace(/[.,]00/, "")}</b><span>{a.kpi.value}</span></Link>
      </div>

      <div className="cols2">
        <div className="box">
          <h2>{a.today} · {a.days[now.dow]}</h2>
          <p style={{ fontWeight: 700 }}>
            <span className={`dot ${todayH?.is_open && !closedToday ? "on" : ""}`} />
            {closedToday || !todayH?.is_open ? a.closedToday : `${todayH.opens}–${todayH.closes} · ${a.opens}: ${todayH.staff || a.nobody}`}
          </p>
          {closedToday
            ? <form action={removeClosure}><input type="hidden" name="day" value={now.date} /><button className="sbtn">{a.reopenToday}</button></form>
            : todayH?.is_open && <form action={addClosure}><input type="hidden" name="day" value={now.date} /><button className="sbtn">{a.closeToday}</button></form>}
          <h3 style={{ marginTop: 20 }}>{a.week}</h3>
          {Array.from({ length: 7 }, (_, i) => {
            const iso = addDaysISO(now.date, i);
            const h = hours.find(x => x.dow === dowOfISO(iso));
            const shut = closures.some(c => c.day === iso) || !h?.is_open;
            return (
              <div className="li" key={iso}>
                <span className="grow">{a.daysShort[dowOfISO(iso)]} {Number(iso.slice(8))}. {Number(iso.slice(5, 7))}.</span>
                <span className={shut ? "muted" : ""}>{shut ? "—" : `${h!.opens}–${h!.closes}`}</span>
                <span className="muted small" style={{ minWidth: 48, textAlign: "right" }}>{shut ? "" : h!.staff}</span>
              </div>
            );
          })}
        </div>
        <div>
          <div className="box">
            <h2><Link href="/admin/marketing" style={{ textDecoration: "none" }}>{a.nav.marketing} →</Link></h2>
            {posts.length ? posts.map(p => (
              <div className="li" key={p.id}>
                <span className="tag">{p.channel}</span>
                <span className="grow">{p.text}</span>
                <span className="muted small">{p.day.slice(8)}. {p.day.slice(5, 7)}.</span>
              </div>
            )) : <p className="muted">—</p>}
          </div>
          <div className="box">
            <h2><Link href="/admin/tasks" style={{ textDecoration: "none" }}>{a.nav.tasks} →</Link></h2>
            {tasks.map(t => (
              <div className="li" key={t.id}><span className="tag">{t.area}</span><span className="grow">{t.text}</span></div>
            ))}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
