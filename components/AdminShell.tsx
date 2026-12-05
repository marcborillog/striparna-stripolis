import Link from "next/link";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import type { Lang } from "@/lib/types";
import { logout, setAdminLang } from "@/app/admin/actions";
import { COOKIE, verifySession } from "@/lib/auth";

export async function adminLang(): Promise<Lang> {
  return (await cookies()).get("admin_lang")?.value === "sl" ? "sl" : "en";
}

/** Who is logged in (Izar or Marc), from the signed session cookie. */
export async function adminUser() {
  return verifySession((await cookies()).get(COOKIE)?.value);
}

export async function AdminShell({ active, children }: { active: string; children: ReactNode }) {
  const lang = await adminLang();
  const a = adict(lang);
  const user = await adminUser();
  const [c] = await sql<{ orders: number; low: number; req: number; tasks: number }[]>`
    select (select count(*) from orders where status in ('new','paid'))::int as orders,
           (select count(*) from products where stock < min_stock and on_order = 0)::int as low,
           (select count(*) from requests where status = 'open')::int as req,
           (select count(*) from tasks where not done)::int as tasks`;
  const items: [string, string, number][] = [
    ["", a.nav.home, 0], ["till", a.nav.till, 0], ["inventory", a.nav.inventory, 0], ["supply", a.nav.supply, c.low + c.req], ["orders", a.nav.orders, c.orders], ["accounts", a.nav.accounts, 0],
    ["marketing", a.nav.marketing, 0], ["hours", a.nav.hours, 0], ["tasks", a.nav.tasks, c.tasks],
  ];
  const back = `/admin${active ? `/${active}` : ""}`;
  return (
    <div className="adm">
      <nav className="side" aria-label="Admin">
        <Link href="/admin" className="brand"><b>Stripolis</b><span>{a.title}</span></Link>
        {items.map(([k, label, count]) => (
          <Link key={k} href={`/admin${k ? `/${k}` : ""}`} className="item" aria-current={active === k ? "page" : undefined}>
            {label}{count > 0 && <span className="pill">{count}</span>}
          </Link>
        ))}
        <div className="foot">
          <form action={setAdminLang} className="langs" style={{ display: "flex" }}>
            <input type="hidden" name="back" value={back} />
            <button name="lang" value="sl" aria-current={lang === "sl" ? "true" : undefined}>SL</button>
            <button name="lang" value="en" aria-current={lang === "en" ? "true" : undefined}>EN</button>
          </form>
          <a href="/sl" target="_blank" rel="noreferrer">{a.nav.site}</a>
          <form action={logout}><button>{a.nav.logout}{user ? ` (${user})` : ""}</button></form>
        </div>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
