"use client";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Every admin button shows it is working: the clicked button gets a spinner and a thin bar runs along the top
 * until the page has updated. One listener for the whole admin, so no button needs its own code.
 */
export function AdminBusy() {
  const path = usePathname();
  const search = useSearchParams();

  useEffect(() => {
    const html = document.documentElement;
    let busyBtn: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const main = document.querySelector(".adm") ?? document.body;

    const clear = () => {
      html.classList.remove("adm-loading");
      busyForm = null;
      busyBtn?.removeAttribute("data-busy");
      busyBtn = null;
      clearTimeout(timer);
    };
    const start = (btn: HTMLElement | null) => {
      clear();
      html.classList.add("adm-loading");
      // set on the next tick, so the clicked button's value is still sent with the form
      if (btn) setTimeout(() => { btn.setAttribute("data-busy", ""); busyBtn = btn; }, 0);
      timer = setTimeout(clear, 20000); // never spin for ever
    };

    let busyForm: HTMLFormElement | null = null;
    const onSubmit = (e: Event) => {
      const ev = e as SubmitEvent;
      const form = ev.target as HTMLFormElement;
      const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      // Buttons that delete or undo something ask first (data-confirm="…").
      const ask = (ev.submitter as HTMLElement | null)?.dataset.confirm ?? form.dataset.confirm;
      if (ask && !window.confirm(ask)) return stop();
      // A second click while the first is still working is ignored (no double stock, no double sale).
      if (busyForm === form && html.classList.contains("adm-loading")) return stop();
      busyForm = form;
      start((ev.submitter as HTMLElement) ?? form.querySelector("button:not([type=button])"));
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const href = a.getAttribute("href") || "";
      if (href.startsWith("/admin") && href !== location.pathname + location.search) start(null);
    };
    // Box page: the price question of a line only has to be answered while the line is ticked and matched to one of ours.
    const onChange = (e: Event) => {
      const el = e.target as HTMLInputElement | HTMLSelectElement;
      const m = /^(ok|m)_(\d+)$/.exec(el.name || "");
      const form = el.form;
      if (!m || !form) return;
      const ok = form.querySelector<HTMLInputElement>(`input[name="ok_${m[2]}"]`);
      const match = form.querySelector<HTMLSelectElement>(`select[name="m_${m[2]}"]`);
      const need = !!ok?.checked && match?.value !== "0";
      form.querySelectorAll<HTMLInputElement>(`input[type=radio][name="p_${m[2]}"]`).forEach((r, i) => { if (i === 0) r.required = need; });
    };
    // When the page content changes after an action, the work is done.
    const obs = new MutationObserver(muts => {
      if (!html.classList.contains("adm-loading")) return;
      if (muts.some(m => m.type === "childList" || m.type === "characterData")) setTimeout(clear, 150);
    });
    obs.observe(main, { childList: true, subtree: true, characterData: true });
    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("change", onChange, true);
    return () => { document.removeEventListener("submit", onSubmit, true); document.removeEventListener("click", onClick, true); document.removeEventListener("change", onChange, true); obs.disconnect(); clear(); };
  }, []);

  // A new page or query: loading is over.
  useEffect(() => { document.documentElement.classList.remove("adm-loading"); document.querySelectorAll("[data-busy]").forEach(b => b.removeAttribute("data-busy")); }, [path, search]);

  return <div className="adm-bar" aria-hidden="true" />;
}
