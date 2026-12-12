"use client";
import { useActionState } from "react";
import { submitRequest, subscribe, type FormState } from "@/app/actions";

export function RequestForm({ t, what }: { t: { what: string; contact: string; send: string; ok: string }; what?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitRequest, {});
  if (state.ok) return <p className="ok" role="status">✓ {t.ok}</p>;
  return (
    <form action={action} className="form-row">
      <label className="sr" htmlFor="rq-what">{t.what}</label>
      <input className="input" id="rq-what" name="what" placeholder={t.what} defaultValue={what} required />
      <label className="sr" htmlFor="rq-contact">{t.contact}</label>
      <input className="input" id="rq-contact" name="contact" placeholder={t.contact} required />
      <button className="btn" disabled={pending}>{t.send}</button>
    </form>
  );
}

export function NewsletterForm({ lang, t, lists, id = "nl-email" }: { lang: string; t: { email: string; send: string; ok: string }; lists?: "comics" | "events" | "comics,events"; id?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(subscribe, {});
  if (state.ok) return <p className="ok" role="status">✓ {t.ok}</p>;
  return (
    <form action={action} className="form-row">
      <input type="hidden" name="lang" value={lang} />
      {lists && <input type="hidden" name="lists" value={lists} />}
      <label className="sr" htmlFor={id}>{t.email}</label>
      <input className="input" id={id} name="email" type="email" placeholder={t.email} required />
      <button className="btn yellow" disabled={pending}>{t.send}</button>
      {state.error && <p className="err">!</p>}
    </form>
  );
}
