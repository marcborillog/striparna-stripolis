import { NextResponse } from "next/server";
import Stripe from "stripe";
import { sql } from "@/lib/db";
import { putBackStock, releaseStaleCheckouts, takeStock } from "@/lib/orders";
import type { Product } from "@/lib/types";
import { ONLINE_PAYMENTS, SITE_URL } from "@/lib/site";
import { notifyTo, trySend } from "@/lib/mail";
import { euro } from "@/lib/format";
import { countryName, parcelGrams, postage, zoneOf, productGrams } from "@/lib/shipping";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const lang = body.lang === "en" ? "en" : "sl";
  const name = String(body.name || "").trim().slice(0, 200);
  const email = String(body.email || "").trim().slice(0, 200);
  const shipping = body.shipping === "post" ? "post" : "pickup";
  const clean = (v: unknown, n: number) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);
  const phone = clean(body.phone, 50);
  const street = clean(body.street, 200), postcode = clean(body.postcode, 12), city = clean(body.city, 100), code = clean(body.country, 2).toUpperCase() || "SI";
  const slovenia = code === "SI";
  const country = countryName(code, lang);
  const address = shipping === "post" ? `${street}\n${postcode} ${city}\n${country}` : "";
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: lang === "sl" ? "Vpiši ime in e-pošto." : "Please enter your name and email." }, { status: 400 });
  if (shipping === "post") {
    const sl = lang === "sl";
    const err = (m: string) => NextResponse.json({ error: m }, { status: 400 });
    if (!zoneOf(code)) return err(sl ? "Izberi državo s seznama. Za druge države nam piši na info@striparnastripolis.com." : "Please choose a country from the list. For other countries, email us at info@striparnastripolis.com.");
    if (street.length < 3 || !/\d/.test(street)) return err(sl ? "Vpiši ulico in hišno številko." : "Please enter your street and house number.");
    if (slovenia ? !/^\d{4}$/.test(postcode) : !/^[A-Za-z0-9 -]{3,10}$/.test(postcode)) return err(sl ? "Vpiši veljavno poštno številko (4 številke, npr. 1000)." : "Please enter a valid postal code (4 digits in Slovenia, e.g. 1000).");
    if (city.length < 2) return err(sl ? "Vpiši kraj." : "Please enter your city.");
    if (phone.replace(/\D/g, "").length < 6) return err(sl ? "Za dostavo vpiši telefonsko številko." : "Please enter a phone number for the delivery.");
  }

  const wanted = (Array.isArray(body.items) ? body.items : [])
    .map((i: { id: unknown; qty: unknown }) => ({ id: Number(i.id), qty: Math.min(20, Math.max(1, Math.floor(Number(i.qty)))) }))
    .filter((i: { id: number; qty: number }) => Number.isInteger(i.id) && i.qty > 0);
  if (!wanted.length) return NextResponse.json({ error: "empty cart" }, { status: 400 });

  const ids = wanted.map((i: { id: number }) => i.id);
  const products = await sql<Product[]>`select * from products where id in ${sql(ids)} and online and price_cents > 0 and (kind = 'merch' or coalesce(pages, 0) > 0)`;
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

  const heavy = lines.find(l => l.p.pickup_only);
  if (shipping === "post" && heavy) return NextResponse.json({ error: lang === "sl"
    ? `»${heavy.p.title}« je pretežak za pošiljanje: prevzameš ga lahko samo v štacuni. Izberi prevzem v štacuni.`
    : `“${heavy.p.title}” is too heavy to post: it can only be picked up in the shop. Please choose pickup.` }, { status: 400 });

  const grams = parcelGrams(lines.map(l => ({ grams: productGrams(l.p), qty: l.qty })));
  const ship = shipping === "post" ? postage(code, grams) : 0;
  if (ship === null) return NextResponse.json({ error: lang === "sl" ? "Paket je pretežak za spletno naročilo. Piši nam na info@striparnastripolis.com." : "This parcel is too heavy to order online. Please email us at info@striparnastripolis.com." }, { status: 400 });
  const total = lines.reduce((s, l) => s + l.p.price_cents * l.qty, 0) + ship;
  const kg = (grams / 1000).toLocaleString(lang === "sl" ? "sl-SI" : "en-GB", { maximumFractionDigits: 1 });
  const stripeKey = ONLINE_PAYMENTS ? process.env.STRIPE_SECRET_KEY : undefined;

  // Newsletter opt-in from the checkout form (unticked by default). Only switches lists ON; the language picked here wins.
  const nl = body.newsletter;
  if (nl && typeof nl === "object" && (nl.comics || nl.events || nl.kids)) {
    const nlLang = nl.lang === "en" ? "en" : nl.lang === "sl" ? "sl" : lang;
    const kids = nlLang === "sl" && !!nl.kids; // the kids' newsletter is Slovenian only
    await sql`insert into subscribers (email, lang, comics, events, kids) values (${email.toLowerCase()}, ${nlLang}, ${!!nl.comics}, ${!!nl.events}, ${kids})
      on conflict (email) do update set lang = excluded.lang, comics = subscribers.comics or excluded.comics, events = subscribers.events or excluded.events, kids = subscribers.kids or excluded.kids`.catch(() => {});
  }

  const [order] = await sql<{ id: number }[]>`
    insert into orders (name, email, phone, lang, shipping, address, note, payment, status, total_cents, shipping_cents, parcel_g)
    values (${name}, ${email}, ${phone}, ${lang}, ${shipping}, ${address}, ${String(body.note || "").slice(0, 500)},
            ${stripeKey ? "stripe" : "later"}, ${stripeKey ? "pending_payment" : "new"}, ${total}, ${ship}, ${shipping === "post" ? grams : null})
    returning id`;
  for (const l of lines) {
    await sql`insert into order_items (order_id, product_id, title, qty, price_cents)
              values (${order.id}, ${l.p.id}, ${`${l.p.author}: ${l.p.title}`}, ${l.qty}, ${l.p.price_cents})`;
  }

  // Hold the copies now (all or nothing), so the till can't sell the same last copy while the customer is paying.
  await releaseStaleCheckouts().catch(() => {});
  const held = await takeStock(order.id, true);
  if (!held.ok) {
    await sql`update orders set status = 'cancelled' where id = ${order.id}`;
    const t = held.short[0] || "";
    return NextResponse.json({ error: lang === "sl" ? `»${t}« je medtem pošel.` : `“${t}” has just sold out.` }, { status: 409 });
  }

  if (!stripeKey) {
    const list = lines.map(l => `- ${l.p.author}: ${l.p.title} × ${l.qty} (${euro(l.p.price_cents * l.qty, "sl")})`).join("\n");
    const note = String(body.note || "").slice(0, 500);
    await trySend(notifyTo(), `Nova rezervacija #${order.id}: ${name}`,
      `New reservation #${order.id}\n\n${list}\n\nTotal: ${euro(total, "sl")}${shipping === "post" ? ` (postage ${euro(ship, "sl")}, parcel about ${kg} kg)` : ""}\n${shipping === "post" ? `Post to:\n${address}` : "Pickup in the shop"}\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone || "-"}\nNote: ${note || "-"}\n\nAdmin: ${SITE_URL}/admin/orders`);
    await trySend(email, lang === "sl" ? `Rezervacija #${order.id} – Striparna Stripolis` : `Reservation #${order.id} – Striparna Stripolis`,
      lang === "sl"
        ? `Živjo, ${name}!\n\nHvala, rezervirali smo:\n${list}\n\nSkupaj: ${euro(total, "sl")}. Zdaj ne plačaš ničesar. ${shipping === "post" ? "Pisali ti bomo s podatki za plačilo in pošiljanje." : "Plačaš ob prevzemu v štacuni, Poljanska cesta 11, Ljubljana. Pišemo ti, ko je pripravljeno."}\n\nLep pozdrav,\nStriparna Stripolis`
        : `Hi ${name},\n\nThanks, we've reserved:\n${list}\n\nTotal: ${euro(total, "en")}. You pay nothing now. ${shipping === "post" ? "We'll email you payment and delivery details." : "Pay when you pick it up at the shop, Poljanska cesta 11, Ljubljana. We'll email you when it's ready."}\n\nBest,\nStriparna Stripolis`);
    return NextResponse.json({ id: order.id });
  }

  const site = process.env.SITE_URL || new URL(req.url).origin;
  const stripe = new Stripe(stripeKey);
  let session: Stripe.Checkout.Session;
  try {
  session = await stripe.checkout.sessions.create({
    mode: "payment",
    // The copies are held for this checkout: let it lapse after the shortest time Stripe allows (30 min) and free them.
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    customer_email: email,
    locale: lang === "sl" ? "sl" : "en",
    line_items: [
      ...lines.map(l => ({ quantity: l.qty, price_data: { currency: "eur", unit_amount: l.p.price_cents, product_data: { name: `${l.p.author}: ${l.p.title}` } } })),
      ...(shipping === "post" ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: ship, product_data: { name: `${lang === "sl" ? "Poštnina" : "Shipping"}: ${country} (~${kg} kg)` } } }] : []),
    ],
    metadata: { order_id: String(order.id) },
    ...(shipping === "post" ? { payment_intent_data: { shipping: { name, phone, address: { line1: street, postal_code: postcode, city, country: code } } } } : {}),
    success_url: `${site}/${lang}/thanks?order=${order.id}`,
    cancel_url: `${site}/${lang}/cart`,
  });
  } catch (e) {
    await sql`update orders set status = 'cancelled' where id = ${order.id}`;
    await putBackStock(order.id);
    throw e;
  }
  await sql`update orders set stripe_session = ${session.id} where id = ${order.id}`;
  return NextResponse.json({ url: session.url });
}
