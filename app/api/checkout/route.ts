import { NextResponse } from "next/server";
import Stripe from "stripe";
import { sql } from "@/lib/db";
import { takeStock } from "@/lib/orders";
import type { Product } from "@/lib/types";
import { ONLINE_PAYMENTS, SITE_URL } from "@/lib/site";
import { notifyTo, trySend } from "@/lib/mail";
import { euro } from "@/lib/format";

const SHIP = 450;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const lang = body.lang === "en" ? "en" : "sl";
  const name = String(body.name || "").trim().slice(0, 200);
  const email = String(body.email || "").trim().slice(0, 200);
  const shipping = body.shipping === "post" ? "post" : "pickup";
  const address = String(body.address || "").trim().slice(0, 500);
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: lang === "sl" ? "Vpišite ime in e-pošto." : "Please enter your name and email." }, { status: 400 });
  if (shipping === "post" && !address) return NextResponse.json({ error: lang === "sl" ? "Vpišite naslov." : "Please enter an address." }, { status: 400 });

  const wanted = (Array.isArray(body.items) ? body.items : [])
    .map((i: { id: unknown; qty: unknown }) => ({ id: Number(i.id), qty: Math.min(20, Math.max(1, Math.floor(Number(i.qty)))) }))
    .filter((i: { id: number; qty: number }) => Number.isInteger(i.id) && i.qty > 0);
  if (!wanted.length) return NextResponse.json({ error: "empty cart" }, { status: 400 });

  const ids = wanted.map((i: { id: number }) => i.id);
  const products = await sql<Product[]>`select * from products where id in ${sql(ids)} and online`;
  const lines = wanted
    .map((w: { id: number; qty: number }) => ({ ...w, p: products.find(p => p.id === w.id) }))
    .filter((l: { p?: Product }) => l.p) as { id: number; qty: number; p: Product }[];
  if (!lines.length) return NextResponse.json({ error: "empty cart" }, { status: 400 });
  const short = lines.find(l => l.qty > l.p.stock);
  if (short) {
    const msg = lang === "sl"
      ? (short.p.stock ? `Od naslova »${short.p.title}« imamo le še ${short.p.stock}.` : `»${short.p.title}« je medtem pošel.`)
      : (short.p.stock ? `We only have ${short.p.stock} of “${short.p.title}” left.` : `“${short.p.title}” has just sold out.`);
    return NextResponse.json({ error: msg, stock: { id: short.p.id, left: short.p.stock } }, { status: 409 });
  }

  const total = lines.reduce((s, l) => s + l.p.price_cents * l.qty, 0) + (shipping === "post" ? SHIP : 0);
  const stripeKey = ONLINE_PAYMENTS ? process.env.STRIPE_SECRET_KEY : undefined;

  const [order] = await sql<{ id: number }[]>`
    insert into orders (name, email, phone, lang, shipping, address, note, payment, status, total_cents)
    values (${name}, ${email}, ${String(body.phone || "").slice(0, 50)}, ${lang}, ${shipping}, ${address}, ${String(body.note || "").slice(0, 500)},
            ${stripeKey ? "stripe" : "later"}, ${stripeKey ? "pending_payment" : "new"}, ${total})
    returning id`;
  for (const l of lines) {
    await sql`insert into order_items (order_id, product_id, title, qty, price_cents)
              values (${order.id}, ${l.p.id}, ${`${l.p.author}: ${l.p.title}`}, ${l.qty}, ${l.p.price_cents})`;
  }

  if (!stripeKey) {
    await takeStock(order.id);
    const list = lines.map(l => `- ${l.p.author}: ${l.p.title} × ${l.qty} (${euro(l.p.price_cents * l.qty, "sl")})`).join("\n");
    const phone = String(body.phone || "").slice(0, 50);
    const note = String(body.note || "").slice(0, 500);
    await trySend(notifyTo(), `Nova rezervacija #${order.id}: ${name}`,
      `New reservation #${order.id}\n\n${list}\n\nTotal: ${euro(total, "sl")}\n${shipping === "post" ? `Post to: ${address}` : "Pickup in the shop"}\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone || "-"}\nNote: ${note || "-"}\n\nAdmin: ${SITE_URL}/admin/orders`);
    await trySend(email, lang === "sl" ? `Rezervacija #${order.id} – Striparna Stripolis` : `Reservation #${order.id} – Striparna Stripolis`,
      lang === "sl"
        ? `Pozdravljeni, ${name}!\n\nHvala, rezervirali smo:\n${list}\n\nSkupaj: ${euro(total, "sl")}. Zdaj ne plačate ničesar. ${shipping === "post" ? "Pisali vam bomo s podatki za plačilo in pošiljanje." : "Plačate ob prevzemu v štacuni, Poljanska cesta 11, Ljubljana. Pišemo vam, ko je pripravljeno."}\n\nLep pozdrav,\nStriparna Stripolis`
        : `Hi ${name},\n\nThanks, we've reserved:\n${list}\n\nTotal: ${euro(total, "en")}. You pay nothing now. ${shipping === "post" ? "We'll email you payment and delivery details." : "Pay when you pick it up at the shop, Poljanska cesta 11, Ljubljana. We'll email you when it's ready."}\n\nBest,\nStriparna Stripolis`);
    return NextResponse.json({ id: order.id });
  }

  const site = process.env.SITE_URL || new URL(req.url).origin;
  const stripe = new Stripe(stripeKey);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: email,
    locale: lang === "sl" ? "sl" : "en",
    line_items: [
      ...lines.map(l => ({ quantity: l.qty, price_data: { currency: "eur", unit_amount: l.p.price_cents, product_data: { name: `${l.p.author}: ${l.p.title}` } } })),
      ...(shipping === "post" ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: SHIP, product_data: { name: lang === "sl" ? "Poštnina" : "Shipping" } } }] : []),
    ],
    metadata: { order_id: String(order.id) },
    success_url: `${site}/${lang}/thanks?order=${order.id}`,
    cancel_url: `${site}/${lang}/cart`,
  });
  await sql`update orders set stripe_session = ${session.id} where id = ${order.id}`;
  return NextResponse.json({ url: session.url });
}
