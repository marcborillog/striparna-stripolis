import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell, adminUser } from "@/components/AdminShell";
import { getSales, getVisits, type Row } from "@/lib/stats";
import { euro } from "@/lib/format";
import { getProducts } from "@/lib/data";
import "./stats.css";

export const dynamic = "force-dynamic";

/* Website statistics, only for Marc (Marc, 13 Dec 2026): visits from Cloudflare Web Analytics, sales from our orders. */
export default async function Stats({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  if ((await adminUser()) !== "Marc") notFound();
  const d = [7, 30, 90].includes(Number((await searchParams).d)) ? Number((await searchParams).d) : 30;
  const [v, s, products] = await Promise.all([getVisits(d), getSales(d), getProducts()]);
  const titleOf = new Map(products.map(p => [p.slug, p.title]));
  const n = (x: number) => x.toLocaleString("en-GB");
  const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(a / b < 0.1 ? 1 : 0)}%` : "–");
  const webOrders = s.web.orders;

  return (
    <AdminShell active="stats">
      <div className="st-head">
        <h1>Website statistics</h1>
        <nav className="tabs">
          {[7, 30, 90].map(x => <Link key={x} href={`/admin/stats?d=${x}`} aria-current={d === x ? "page" : undefined}>{x} days</Link>)}
        </nav>
      </div>
      <p className="lead">Only you see this page. Visits come from Cloudflare Web Analytics (no cookies; counted since 13 Dec 2026), sales from the orders in the admin.</p>

      <div className="kpis big">
        <div className="kpi"><b>{v.ok ? n(v.visits) : "–"}</b><span>Visits</span><small>{v.ok ? `${n(v.views)} pages viewed` : "Cloudflare not connected yet"}</small></div>
        <div className="kpi"><b>{n(webOrders)}</b><span>Web orders</span><small>{euro(s.web.cents, "en")} · {s.web.pickup} pick-up, {s.web.post} by post</small></div>
        <div className="kpi"><b className="pos">{v.ok ? pct(webOrders, v.visits) : "–"}</b><span>Conversion</span><small>web orders per visit</small></div>
        <div className="kpi"><b>{webOrders ? euro(Math.round(s.web.cents / webOrders), "en") : "–"}</b><span>Average web order</span><small>shop till: {n(s.shop.orders)} sales, {euro(s.shop.cents, "en")}</small></div>
        <div className="kpi"><b>{n(s.subscribers)}</b><span>New subscribers</span><small>{n(s.requests)} comic request{s.requests === 1 ? "" : "s"} from the site</small></div>
      </div>

      {!v.ok && (
        <div className="box muted">
          {v.reason === "not-connected" ? "Visits will show here once the read-only Cloudflare key is saved in Vercel (CF_ANALYTICS_TOKEN, CF_ACCOUNT_ID, CF_SITE_TAG)." : `Cloudflare didn't answer just now (${v.detail}). Try again in a minute.`}
        </div>
      )}

      {v.ok && (
        <>
          <section className="st-card">
            <h2>Visits per day</h2>
            <Bars rows={v.byDay.map(r => ({ label: r.day.slice(5).replace("-", "/"), value: r.visits, note: `${r.visits} visits, ${r.views} pages` }))} />
          </section>

          <section className="st-card">
            <h2>From visit to order</h2>
            <p className="muted small">Page views at each step. The drop between steps is where people leave.</p>
            <Funnel steps={[
              ["Home page", v.funnel.home], ["Shop list", v.funnel.shop], ["A book's page", v.funnel.product], ["Cart", v.funnel.cart], ["Order placed", Math.max(v.funnel.thanks, 0)],
            ]} />
          </section>

          <div className="st-grid">
            <section className="st-card"><h2>Where visitors come from</h2><List rows={v.referrers} empty="Mostly direct visits (typed address, bookmarks, apps)." /></section>
            <section className="st-card"><h2>Most viewed books</h2><List rows={v.products.map(r => ({ ...r, key: titleOf.get(r.key) || r.key }))} empty="No book pages viewed yet." /></section>
            <section className="st-card"><h2>Most viewed pages</h2><List rows={v.pages} /></section>
            <section className="st-card"><h2>Countries</h2><List rows={v.countries} /></section>
            <section className="st-card"><h2>Devices</h2><List rows={v.devices.map(r => ({ ...r, key: r.key ? r.key[0].toUpperCase() + r.key.slice(1) : "Other" }))} /></section>
          </div>
        </>
      )}

      <div className="st-grid">
        <section className="st-card">
          <h2>Sales per day</h2>
          <p className="muted small"><i className="st-dot web" /> website <i className="st-dot shop" /> shop till</p>
          <Bars rows={s.byDay.map(r => ({ label: r.day.slice(5).replace("-", "/"), value: r.web + r.shop, part: r.web, note: `web ${euro(r.web, "en")}, shop ${euro(r.shop, "en")}` }))} money />
        </section>
        <section className="st-card">
          <h2>Best sellers online</h2>
          {s.top.length === 0 ? <p className="muted">No web orders in this period.</p> : (
            <ol className="st-list">{s.top.map(t => <li key={t.title}><span>{t.slug ? <a href={`/en/shop/${t.slug}`} target="_blank" rel="noreferrer">{t.title}</a> : t.title}</span><b>{t.qty}×</b><em>{euro(t.cents, "en")}</em></li>)}</ol>
          )}
        </section>
      </div>
    </AdminShell>
  );
}

function List({ rows, empty }: { rows: Row[]; empty?: string }) {
  if (!rows.length) return <p className="muted">{empty || "Nothing yet."}</p>;
  const max = Math.max(...rows.map(r => r.views), 1);
  return (
    <ol className="st-list">
      {rows.map(r => <li key={r.key} style={{ ["--w" as string]: `${(r.views / max) * 100}%` }}><span>{r.key || "(direct)"}</span><b>{r.views.toLocaleString("en-GB")}</b></li>)}
    </ol>
  );
}

function Bars({ rows, money }: { rows: { label: string; value: number; part?: number; note: string }[]; money?: boolean }) {
  if (!rows.length) return <p className="muted">Nothing in this period yet.</p>;
  const max = Math.max(...rows.map(r => r.value), 1);
  return (
    <div className="st-bars" role="img" aria-label={rows.map(r => `${r.label}: ${r.note}`).join("; ")}>
      {rows.map(r => (
        <div key={r.label} className="st-bar" title={`${r.label}: ${r.note}`}>
          <div className="st-col" style={{ height: `${(r.value / max) * 100}%` }}>
            {r.part !== undefined && <div className="st-part" style={{ height: `${r.value ? (r.part / r.value) * 100 : 0}%` }} />}
          </div>
          <small>{r.label}</small>
          {!money && rows.length <= 31 && <em>{r.value}</em>}
        </div>
      ))}
    </div>
  );
}

function Funnel({ steps }: { steps: [string, number][] }) {
  const top = Math.max(steps[0][1], 1);
  return (
    <ol className="st-funnel">
      {steps.map(([label, value], i) => (
        <li key={label}>
          <span>{label}</span>
          <div><i style={{ width: `${Math.max((value / top) * 100, value ? 1.5 : 0)}%` }} /></div>
          <b>{value.toLocaleString("en-GB")}</b>
          <em>{i > 0 ? (steps[i - 1][1] ? `${Math.round((value / steps[i - 1][1]) * 100)}% of previous` : "–") : ""}</em>
        </li>
      ))}
    </ol>
  );
}
