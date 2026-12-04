import nodemailer from "nodemailer";

/**
 * Sends email from the shop's own mailbox (Zoho) over SMTP.
 * Needs ZOHO_SMTP_USER (e.g. info@striparnastripolis.com) and ZOHO_SMTP_PASS
 * (a Zoho app password). ZOHO_SMTP_HOST defaults to the EU data centre.
 */
export const mailFrom = () => process.env.ZOHO_SMTP_USER || "";
export const mailReady = () => Boolean(process.env.ZOHO_SMTP_USER && process.env.ZOHO_SMTP_PASS);

export async function sendMail(to: string, subject: string, text: string) {
  if (!mailReady()) throw new Error("Email is not set up (ZOHO_SMTP_USER / ZOHO_SMTP_PASS).");
  const t = nodemailer.createTransport({
    host: process.env.ZOHO_SMTP_HOST || "smtp.zoho.eu",
    port: 465,
    secure: true,
    auth: { user: process.env.ZOHO_SMTP_USER, pass: process.env.ZOHO_SMTP_PASS },
  });
  const from = `Striparna Stripolis <${mailFrom()}>`;
  // A copy goes to our own inbox so the order is on record there too.
  await t.sendMail({ from, to, bcc: mailFrom(), subject, text });
}
