// Stripe webhook: point it at /api/stripe for the event checkout.session.completed
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { sql } from "@/lib/db";
import { takeStock } from "@/lib/orders";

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
  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const id = Number(s.metadata?.order_id);
    if (id) {
      const updated = await sql`update orders set status = 'paid' where id = ${id} and status = 'pending_payment' returning id`;
      if (updated.length) await takeStock(id);
    }
  }
  return NextResponse.json({ received: true });
}
