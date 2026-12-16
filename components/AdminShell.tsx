import Link from "next/link";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { adict } from "@/lib/admin-i18n";
import type { Lang } from "@/lib/types";
import { logout, setAdminLang } from "@/app/admin/actions";
import { COOKIE, verifySession } from "@/lib/auth";
import { Suspense } from "react";
import { AdminBusy } from "@/components/AdminBusy";
import { getTextStore } from "@/lib/texts";

export async function adminLang(): Promise<Lang> {
  const c = (await cookies()).get("admin_lang")?.value;
  if (c === "sl" || c === "en") return c;
  // No choice saved yet: Izar gets Slovenian, Marc English.
  return (await adminUser())?.toLowerCase().startsWith("izar") ? "sl" : "en";
}

/** Who is logged in (Izar or Marc), from the signed session cookie. */
export async function adminUser() {
  return verifySession((await cookies()).get(COOKIE)?.value);
}

export async function AdminShell({ active, children }: { active: string; children: ReactNode }) {
  const lang = await adminLang();
  const a = adict(lang);
  const user = await adminUser();
  const [c] = await sql<{ orders: number; low: number; req: number; tasks: number; boxes: number }[]>`
    select (select count(*) from orders where status in ('new','paid'))::int as orders,
           (select count(*) from products where stock < min_stock and on_order = 0)::int as low,
           (select count(*) from requests where status = 'open')::int as req,
           (select count(*) from tasks where not done)::int as tasks,
           (select count(*) from boxes where status = 'coming')::int as boxes`;
  const items: [string, string, number][] = [
    ["", a.nav.home, 0], ["till", a.nav.till, 0], ["boxes", a.nav.boxes, c.boxes], ["inventory", a.nav.inventory, 0], ["online", a.nav.online, 0], ["orders", a.nav.orders, c.orders + c.req],
    // Restock from suppliers, with the Pinceel stock check: its own menu entry so it can't be missed (Marc, 16 Dec 2026)
    ["supply", a.nav.supply, 0], ["events", a.nav.events, 0],
    // Website texts: Izar checks the Slovenian, Marc the English; the pill counts what is waiting for this person (Marc, 14 Dec)
    ["texts", lang === "sl" ? "Besedila" : "Texts", (await getTextStore()).check[user === "Marc" ? "en" : "sl"].length],
    // Website statistics: Marc only (Marc, 13 Dec 2026)
    ...(user === "Marc" ? [["stats", lang === "sl" ? "Statistika" : "Stats", 0] as [string, string, number]] : []),
  ];
  const more: [string, string, number][] = [];
  const back = `/admin${active ? `/${active}` : ""}`;
  return (
    <div className="adm">
      <Suspense fallback={null}><AdminBusy /></Suspense>
      {/* This browser belongs to us: its visits to the website never count in the statistics (Marc, 16 Dec 2026). */}
      <script dangerouslySetInnerHTML={{ __html: `try{localStorage.setItem("stripolis-staff","1")}catch(e){}` }} />
      <nav className="side" aria-label="Admin">
        <Link href="/admin" className="brand"><b>Stripolis</b><span>{a.title}</span></Link>
        {items.map(([k, label, count]) => (
          <Link key={k} href={`/admin${k ? `/${k}` : ""}`} className="item" aria-current={active === k ? "page" : undefined}>
            {label}{count > 0 && <span className="pill">{count}</span>}
          </Link>
        ))}
        {more.length > 0 && <div className="more">{a.nav.more}</div>}
        {more.map(([k, label, count]) => (
          <Link key={k} href={`/admin/${k}`} className="item small" aria-current={active === k ? "page" : undefined}>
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
          <Link href="/admin/password">{lang === "sl" ? "Spremeni geslo" : "Change password"}</Link>
          <form action={logout}><button>{a.nav.logout}{user ? ` (${user})` : ""}</button></form>
        </div>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
