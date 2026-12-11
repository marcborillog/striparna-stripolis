// Stripe webhook: point it at /api/stripe for the events checkout.session.completed and checkout.session.expired
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { sql } from "@/lib/db";
import { putBackStock, takeStock } from "@/lib/orders";
import { euro } from "@/lib/format";
import { notifyTo, trySend } from "@/lib/mail";
import { SITE_URL } from "@/lib/site";

export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY, secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key || !secret) return NextResponse.json({ error: "stripe not configured" }, { status: 400 });
  const stripe = new Stripe(key);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") || "", secret);
  } catch {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }
  const s = event.data.object as Stripe.Checkout.Session;
  const id = Number(s.metadata?.order_id);
  if (!id) return NextResponse.json({ received: true });

  if (event.type === "checkout.session.completed" && s.payment_status === "paid") {
    const [o] = await sql<{ id: number; name: string; email: string; lang: string; shipping: string; address: string; total_cents: number }[]>`
      update orders set status = 'paid' where id = ${id} and status in ('pending_payment', 'cancelled')
      returning id, name, email, lang, shipping, address, total_cents`;
    if (o) {
      // Normally the copies were held at checkout and this does nothing. If they were released meanwhile and
      // the last copy got sold in the shop, the order is paid but short: tell the shop straight away.
      const { short } = await takeStock(id);
      if (short.length) await trySend(notifyTo(), `⚠ Plačano naročilo #${id} brez izvoda`,
        `Order #${id} is paid, but there is no copy left of:\n${short.map(t => `- ${t}`).join("\n")}\n\nOrder it from the supplier and tell the customer, or refund it in Stripe.\n\nAdmin: ${SITE_URL}/admin/orders`);
      const items = await sql<{ title: string; qty: number; price_cents: number }[]>`select title, qty, price_cents from order_items where order_id = ${id}`;
      const list = items.map(i => `- ${i.title} × ${i.qty} (${euro(i.price_cents * i.qty, "sl")})`).join("\n");
      const post = o.shipping === "post";
      await trySend(notifyTo(), `Plačano naročilo #${id}: ${o.name}`,
        `Paid order #${id} (card, Stripe)\n\n${list}\n\nTotal: ${euro(o.total_cents, "sl")}\n${post ? `Post to: ${o.address}` : "Pickup in the shop"}\n\nName: ${o.name}\nEmail: ${o.email}\n\nAdmin: ${SITE_URL}/admin/orders`);
      await trySend(o.email, o.lang === "sl" ? `Naročilo #${id} je plačano – Striparna Stripolis` : `Order #${id} is paid – Striparna Stripolis`,
        o.lang === "sl"
          ? `Pozdravljeni, ${o.name}!\n\nHvala, plačilo je prejeto:\n${list}\n\nSkupaj: ${euro(o.total_cents, "sl")}. ${post ? "Pošljemo vam ga v nekaj dneh." : "Pišemo vam, ko bo pripravljeno za prevzem na Poljanski cesti 11 v Ljubljani."}\n\nLep pozdrav,\nStriparna Stripolis`
          : `Hi ${o.name},\n\nThanks, your payment is in:\n${list}\n\nTotal: ${euro(o.total_cents, "en")}. ${post ? "We'll post it within a few days." : "We'll email you when it's ready to pick up at Poljanska cesta 11, Ljubljana."}\n\nBest,\nStriparna Stripolis`);
    }
  }
  // Abandoned checkout: close the order and put the held copies back.
  if (event.type === "checkout.session.expired") {
    const [o] = await sql`update orders set status = 'cancelled' where id = ${id} and status = 'pending_payment' returning id`;
    if (o) await putBackStock(id);
  }
  return NextResponse.json({ received: true });
}
