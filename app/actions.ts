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
  // Optional hidden field "lists": "comics", "events", "kids" (Slovenian only) or a comma list. Missing = both.
  // Signing up again only switches lists ON, never off; the first signup's language stays.
  const asked = String(form.get("lists") || "").split(",").map(s => s.trim()).filter(Boolean);
  const comics = asked.length === 0 || asked.includes("comics");
  const events = asked.length === 0 || asked.includes("events");
  const kids = lang === "sl" && asked.includes("kids");
  await sql`insert into subscribers (email, lang, comics, events, kids) values (${email}, ${lang}, ${comics}, ${events}, ${kids})
    on conflict (email) do update set comics = subscribers.comics or excluded.comics, events = subscribers.events or excluded.events, kids = subscribers.kids or excluded.kids`;
  return { ok: true };
}
