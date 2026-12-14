import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminShell, adminLang, adminUser } from "@/components/AdminShell";
import { GROUPS, defaultTexts, getTextStore, leaves } from "@/lib/texts";
import { saveTexts } from "../actions";
import "./texts.css";

export const dynamic = "force-dynamic";

/* Website texts (Marc, 14 Dec 2026): every text of the site in Slovenian and English, side by side.
 * Izar checks the Slovenian, Marc the English. Changing one language marks the other "to check". */
export default async function Texts({ searchParams }: { searchParams: Promise<{ g?: string; f?: string; list?: string }> }) {
  // "Texts" opens the website itself in edit mode (Marc, 14 Dec): click a text to change it. The list stays at ?list=1.
  const sp0 = await searchParams;
  if (!sp0.list && !sp0.g && !sp0.f) redirect(`/${(await adminUser()) === "Marc" ? "en" : "sl"}?edit=1`);
  const lang = await adminLang();
  const sl = lang === "sl";
  const user = await adminUser();
  const mine: "sl" | "en" = user === "Marc" ? "en" : "sl";
  const sp = await searchParams;
  const group = GROUPS.some(g => g.id === sp.g) ? sp.g! : "site";
  const onlyCheck = sp.f === "check";
  const store = await getTextStore();
  const [dsl, den] = await Promise.all([defaultTexts(group, "sl"), defaultTexts(group, "en")]);
  const defSl = new Map(leaves(dsl, group)), defEn = new Map(leaves(den, group));
  const keys = [...new Set([...defSl.keys(), ...defEn.keys()])];
  const check = { sl: new Set(store.check.sl), en: new Set(store.check.en) };
  const rows = keys
    .map(k => ({ k, sl: store.sl[k] ?? defSl.get(k), en: store.en[k] ?? defEn.get(k), edited: k in store.sl || k in store.en, chk: { sl: check.sl.has(k), en: check.en.has(k) } }))
    .filter(r => !onlyCheck || r.chk[mine]);
  const countFor = (g: string) => store.check[mine].filter(k => k.startsWith(`${g}.`)).length;
  const href = (g: string, f = onlyCheck) => `/admin/texts?list=1&g=${g}${f ? "&f=check" : ""}`;
  const rowsFor = (t = "") => Math.min(12, Math.max(1, Math.ceil(t.length / 45) + (t.match(/\n/g)?.length || 0)));

  return (
    <AdminShell active="texts">
      <h1>{sl ? "Besedila spletne strani" : "Website texts"}</h1>
      <p className="lead">
        {sl
          ? "Vsa besedila strani, slovensko in angleško drugo ob drugem. Popravite slovenščino in kliknite Shrani: na strani je takoj. Ko spremenite eno jezikovno različico, se druga označi za pregled (angleščino pregleda Marc)."
          : "Every text on the site, Slovenian and English side by side. Edit and press Save: it is live straight away. When one language of a text changes, the other is marked to check (Izar checks the Slovenian, you the English)."}
      </p>
      <nav className="tabs">
        {GROUPS.map(g => (
          <Link key={g.id} href={href(g.id)} aria-current={group === g.id ? "page" : undefined}>
            {sl ? g.sl.split(" (")[0] : g.en.split(" (")[0]}{countFor(g.id) > 0 && <span className="pill" style={{ marginLeft: 6 }}>{countFor(g.id)}</span>}
          </Link>
        ))}
      </nav>
      <div className="tx-bar">
        <span className="muted small">{sl ? GROUPS.find(g => g.id === group)!.sl : GROUPS.find(g => g.id === group)!.en}</span>
        <a className="tx-filter" href={`/${lang}?edit=1`} target="_blank" rel="noreferrer">{sl ? "✎ Urejaj kar na strani ↗" : "✎ Edit right on the website ↗"}</a>
        <Link className="tx-filter" href={href(group, !onlyCheck)}>
          {onlyCheck ? (sl ? "Pokaži vse" : "Show all") : (sl ? `Samo za pregled (${countFor(group)})` : `Only to check (${countFor(group)})`)}
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="box muted">{sl ? "Ni ničesar za pregled. Hvala!" : "Nothing to check. Thank you!"}</p>
      ) : (
        <form action={saveTexts} className="tx-form">
          <input type="hidden" name="group" value={group} />
          <div className="tx-head"><span /><b>Slovenščina</b><b>English</b></div>
          {rows.map(r => (
            <div className={`tx-row${r.edited ? " edited" : ""}`} key={r.k}>
              <code title={r.k}>{r.k.slice(group.length + 1)}</code>
              {(["sl", "en"] as const).map(l => {
                const v = l === "sl" ? r.sl : r.en;
                return (
                  <div className={`tx-cell${r.chk[l] ? " check" : ""}`} key={l}>
                    {v === undefined ? <span className="muted small">—</span> : (
                      <>
                        <textarea className="ainput" name={`${l}:${r.k}`} defaultValue={v} rows={rowsFor(v)} lang={l} spellCheck />
                        {r.chk[l] && (
                          <label className="tx-ok"><input type="checkbox" name={`ok-${l}:${r.k}`} />
                            {l === "sl" ? (sl ? "Angleščina se je spremenila: preverite. Slovenščina je v redu" : "English changed: Slovenian to check. It's fine") : (sl ? "Slovenščina se je spremenila: angleščino preveri Marc. Je v redu" : "Slovenian changed: check the English. It's fine")}
                          </label>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          <div className="tx-save"><button className="btn">{sl ? "Shrani" : "Save"}</button></div>
        </form>
      )}
    </AdminShell>
  );
}
