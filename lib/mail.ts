import nodemailer from "nodemailer";

/**
 * Sends email from the shop's own mailbox (Zoho) over SMTP.
 * Needs ZOHO_SMTP_USER (e.g. info@striparnastripolis.com) and ZOHO_SMTP_PASS
 * (a Zoho app password). ZOHO_SMTP_HOST defaults to the EU data centre.
 */
export const mailFrom = () => process.env.ZOHO_SMTP_USER || "";
export const mailReady = () => Boolean(process.env.ZOHO_SMTP_USER && process.env.ZOHO_SMTP_PASS);

export async function sendMail(to: string, subject: string, text: string, copyToShop = true) {
  if (!mailReady()) throw new Error("Email is not set up (ZOHO_SMTP_USER / ZOHO_SMTP_PASS).");
  const t = nodemailer.createTransport({
    host: process.env.ZOHO_SMTP_HOST || "smtp.zoho.eu",
    port: 465,
    secure: true,
    auth: { user: process.env.ZOHO_SMTP_USER, pass: process.env.ZOHO_SMTP_PASS },
  });
  const from = `Striparna Stripolis <${mailFrom()}>`;
  // A copy goes to our own inbox so the order is on record there too.
  await t.sendMail({ from, to, bcc: copyToShop && to !== mailFrom() ? mailFrom() : undefined, subject, text });
}

/** Where reservation and request alerts go: NOTIFY_EMAIL, else the shop mailbox itself. */
export const notifyTo = () => process.env.NOTIFY_EMAIL || mailFrom();

/** Best effort: an email problem must never break a reservation. Returns whether it was sent. */
export async function trySend(to: string, subject: string, text: string) {
  if (!mailReady() || !to) return false;
  try { await sendMail(to, subject, text, false); return true; }
  catch (e) { console.error("mail", e); return false; }
}
