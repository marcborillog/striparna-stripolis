import { AdminShell, adminLang, adminUser } from "@/components/AdminShell";
import { changePassword } from "../actions";

export const dynamic = "force-dynamic";

const T = {
  sl: { title: "Spremeni geslo", current: "Trenutno geslo", next: "Novo geslo (vsaj 8 znakov)", again: "Novo geslo še enkrat", save: "Shrani novo geslo",
    ok: "Geslo je spremenjeno. Naslednjič se prijavi z novim.", err: { current: "Trenutno geslo ni pravo.", short: "Novo geslo mora imeti vsaj 8 znakov.", match: "Novi gesli se ne ujemata." } as Record<string, string> },
  en: { title: "Change password", current: "Current password", next: "New password (at least 8 characters)", again: "New password again", save: "Save new password",
    ok: "Password changed. Use the new one next time you log in.", err: { current: "The current password is wrong.", short: "The new password needs at least 8 characters.", match: "The new passwords don't match." } as Record<string, string> },
};

export default async function Password({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const lang = await adminLang();
  const t = T[lang];
  const { ok, err } = await searchParams;
  return (
    <AdminShell active="password">
      <h1>{t.title} <span className="muted" style={{ fontWeight: 400 }}>· {await adminUser()}</span></h1>
      {ok && <p className="box" role="status">✓ {t.ok}</p>}
      {err && <p className="box" role="alert" style={{ borderColor: "var(--red)" }}>{t.err[err] ?? err}</p>}
      <form action={changePassword} className="box exp-form" style={{ maxWidth: 420 }}>
        <label>{t.current}<input className="ainput" type="password" name="current" autoComplete="current-password" required /></label>
        <label>{t.next}<input className="ainput" type="password" name="next" autoComplete="new-password" minLength={8} required /></label>
        <label>{t.again}<input className="ainput" type="password" name="again" autoComplete="new-password" minLength={8} required /></label>
        <button className="btn">{t.save}</button>
      </form>
    </AdminShell>
  );
}
