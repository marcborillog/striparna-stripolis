"use server";
import { sql } from "@/lib/db";
import { notifyTo, trySend } from "@/lib/mail";

export type FormState = { ok?: boolean; error?: string };

export async function submitRequest(_: FormState, form: FormData): Promise<FormState> {
  const what = String(form.get("what") || "").trim().slice(0, 300);
  const contact = String(form.get("contact") || "").trim().slice(0, 200);
  if (!what || !contact) return { error: "missing" };
  await sql`insert into requests (what, contact, source) values (${what}, ${contact}, 'web')`;
  await trySend(notifyTo(), `Customer request: ${what.slice(0, 60)}`, `Someone asked for a title on the website.\n\nWhat: ${what}\nContact: ${contact}\n\nSee it in Admin → Orders → Customer requests: ${process.env.SITE_URL || "https://striparnastripolis.com"}/admin/orders?c=req`);
  return { ok: true };
}

export async function subscribe(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") || "").trim().toLowerCase().slice(0, 200);
  const lang = form.get("lang") === "en" ? "en" : "sl";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "email" };
  await sql`insert into subscribers (email, lang) values (${email}, ${lang}) on conflict (email) do nothing`;
  return { ok: true };
}
