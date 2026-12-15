import { sql } from "./db";

/* Statistics for Marc's admin panel (Marc, 13 Dec 2026). Two sources:
 *  - visits: Cloudflare Web Analytics (cookieless beacon on the public pages), read with a read-only API token;
 *  - sales: our own orders table (web and shop).
 * Only read when Marc opens /admin/stats, so it costs almost nothing in Neon transfer. */

export type Row = { key: string; views: number; visits: number };
export type Visits = {
  ok: true;
  views: number; visits: number;
  byDay: { day: string; views: number; visits: number }[];
  pages: Row[]; referrers: Row[]; countries: Row[]; devices: Row[];
  funnel: { home: number; shop: number; product: number; cart: number; thanks: number };
  products: Row[];
} | { ok: false; reason: "not-connected" | "error"; detail?: string };

const CF = {
  token: process.env.CF_ANALYTICS_TOKEN || "",
  // Marc's Cloudflare account (not a secret). Without a site tag, the site is picked by its domain.
  account: process.env.CF_ACCOUNT_ID || "8b4c3da3d6485d8854e87c34fbe137aa",
  site: process.env.CF_SITE_TAG || "",
};

async function rum(dim: string, from: string, to: string, limit: number) {
  const query = `query($a: String!, $f: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!) {
    viewer { accounts(filter: { accountTag: $a }) {
      rumPageloadEventsAdaptiveGroups(filter: $f, limit: ${limit}, orderBy: [count_DESC]) { count sum { visits } dimensions { ${dim} } }
    } } }`;
  const r = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { authorization: `Bearer ${CF.token}`, "content-type": "application/json" },
    body: JSON.stringify({ query, variables: { a: CF.account, f: { ...(CF.site ? { siteTag: CF.site } : { requestHost: "striparnastripolis.com" }), datetime_geq: from, datetime_lt: to } } }),
    next: { revalidate: 600 },
    signal: AbortSignal.timeout(15_000),
  });
  const j = await r.json();
  if (j.errors?.length) throw new Error(j.errors[0].message);
  const groups = j.data?.viewer?.accounts?.[0]?.rumPageloadEventsAdaptiveGroups || [];
  return groups.map((g: { count: number; sum: { visits: number }; dimensions: Record<string, string> }) =>
    ({ key: String(g.dimensions[dim] ?? ""), views: g.count, visits: g.sum?.visits ?? 0 })) as Row[];
}

/** Paths without the language: /en/shop/x and /sl/shop/x count as the same page. */
const bare = (p: string) => (p.replace(/^\/(sl|en)(?=\/|$)/, "") || "/").replace(/\/$/, "") || "/";

function merge(rows: Row[], f: (k: string) => string) {
  const m = new Map<string, Row>();
  for (const r of rows) {
    const k = f(r.key);
    const o = m.get(k) || { key: k, views: 0, visits: 0 };
    o.views += r.views; o.visits += r.visits; m.set(k, o);
  }
  return [...m.values()].sort((a, b) => b.views - a.views);
}

export async function getVisits(days: number): Promise<Visits> {
  if (!CF.token || !CF.account) return { ok: false, reason: "not-connected" };
  const to = new Date(), from = new Date(to.getTime() - days * 864e5);
  const [f, t] = [from.toISOString(), to.toISOString()];
  try {
    const [byDay, paths, refs, countries, devices] = await Promise.all([
      rum("date", f, t, 400), rum("requestPath", f, t, 1000), rum("refererHost", f, t, 50), rum("countryName", f, t, 30), rum("deviceType", f, t, 10),
    ]);
    const pages = merge(paths, bare);
    const sum = (test: (p: string) => boolean) => pages.filter(r => test(r.key)).reduce((s, r) => s + r.views, 0);
    const own = /striparnastripolis\.com$/;
    return {
      ok: true,
      views: byDay.reduce((s, r) => s + r.views, 0),
      visits: byDay.reduce((s, r) => s + r.visits, 0),
      byDay: byDay.map(r => ({ day: r.key, views: r.views, visits: r.visits })).sort((a, b) => a.day.localeCompare(b.day)),
      pages: pages.slice(0, 15),
      referrers: merge(refs, k => (k && !own.test(k) ? k.replace(/^www\./, "").replace(/^(l\.|lm\.|m\.)?(facebook|instagram)\.com$/, "$2.com") : "")).filter(r => r.key).slice(0, 12),
      countries: countries.slice(0, 12),
      devices,
      funnel: {
        home: sum(p => p === "/"),
        shop: sum(p => p === "/shop" || p.startsWith("/shop?")),
        product: sum(p => /^\/shop\/[^/]+$/.test(p)),
        cart: sum(p => p === "/cart"),
        thanks: sum(p => p === "/thanks"),
      },
      products: pages.filter(r => /^\/shop\/[^/]+$/.test(r.key)).map(r => ({ ...r, key: r.key.slice(6) })).slice(0, 12),
    };
  } catch (e) {
    return { ok: false, reason: "error", detail: (e as Error).message.slice(0, 200) };
  }
}

export type Sales = {
  web: { orders: number; cents: number; post: number; pickup: number };
  shop: { orders: number; cents: number };
  byDay: { day: string; web: number; shop: number }[];
  top: { title: string; qty: number; cents: number; slug: string | null }[];
  subscribers: number; requests: number;
};

export async function getSales(days: number): Promise<Sales> {
  const since = sql`now() - ${days + " days"}::interval`;
  const ok = sql`status not in ('cancelled', 'pending_payment')`;
  const [[web], [shop], byDay, top, [extra]] = await Promise.all([
    sql<{ orders: number; cents: number; post: number; pickup: number }[]>`
      select count(*)::int as orders, coalesce(sum(total_cents), 0)::int as cents,
             count(*) filter (where shipping = 'post')::int as post, count(*) filter (where shipping <> 'post')::int as pickup
      from orders where channel = 'web' and ${ok} and created_at >= ${since}`,
    sql<{ orders: number; cents: number }[]>`
      select count(*)::int as orders, coalesce(sum(total_cents), 0)::int as cents from orders where channel = 'shop' and ${ok} and created_at >= ${since}`,
    sql<{ day: string; web: number; shop: number }[]>`
      select to_char(created_at at time zone 'Europe/Ljubljana', 'YYYY-MM-DD') as day,
             coalesce(sum(total_cents) filter (where channel = 'web'), 0)::int as web, coalesce(sum(total_cents) filter (where channel = 'shop'), 0)::int as shop
      from orders where ${ok} and created_at >= ${since} group by 1 order by 1`,
    sql<{ title: string; qty: number; cents: number; slug: string | null }[]>`
      select i.title, sum(i.qty)::int as qty, sum(i.qty * i.price_cents)::int as cents, max(p.slug) as slug
      from order_items i join orders o on o.id = i.order_id left join products p on p.id = i.product_id
      where o.channel = 'web' and o.status not in ('cancelled', 'pending_payment') and o.created_at >= ${since}
      group by i.title order by qty desc, cents desc limit 10`,
    sql<{ subscribers: number; requests: number }[]>`
      select (select count(*) from subscribers where created_at >= ${since})::int as subscribers,
             (select count(*) from requests where source = 'web' and created_at >= ${since})::int as requests`,
  ]);
  return { web, shop, byDay, top, subscribers: extra.subscribers, requests: extra.requests };
}
