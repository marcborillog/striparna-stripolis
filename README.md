# Striparna Stripolis

New website and back office for Striparna Stripolis, the comic shop at Poljanska cesta 11, Ljubljana.

- **Public site** in Slovenian (`/sl`) and English (`/en`): home, shop with filters and search, a page per book with Izar's own review, cart and checkout, about, visit (live "open now" status from the hours in the database), "we'll order it for you" request form, newsletter sign-up.
- **`/admin`** (password protected): everything the shop runs on, in one place, in Slovenian or English.
  - **Pregled / Overview**: one "next step" (the most urgent thing to do), today's hours and who opens, the next 7 days, upcoming posts and tasks.
  - **Zaloga / Inventory**: −/+ per title when a copy is sold or arrives, edit/add titles, show online or not, featured on the home page.
  - **Dobava / Restock**: sold-out titles and customer requests grouped by supplier, with a ready-made order email; mark as ordered, then "received" adds the copies to the shelf.
  - **Naročila / Orders**: online orders, new → ready (email the customer) → collected/shipped.
  - **Marketing**: strategy, a two-week post calendar (idea → ready → posted), post ideas generated from new arrivals, the banner at the top of the site, newsletter subscribers.
  - **Urnik / Hours**: weekly hours and who opens, closed days. The website updates straight away.
  - **Naloge / Tasks**: a simple to-do list by area.

## Data

The catalogue (54 titles, prices, covers and Izar's descriptions) was imported from the old Ecwid shop (`striparnastripolis.company.site`) in December 2026 and lives in `db/catalog.mjs`. English descriptions are translations of Izar's Slovenian; he should check them. Cover images still point at the old shop's CDN; replace them in the admin (cover image URL) before the Ecwid store is closed.

Stock is set to 1 for every title until the shelves are counted. Suppliers are three placeholders to fill in with real names and emails.

## Stack

Next.js 15 (App Router, server actions), PostgreSQL via `postgres`, optional Stripe Checkout. No CSS framework (`app/site.css`, `app/admin/admin.css`).

## Run locally

```bash
cp .env.example .env.local   # fill in DATABASE_URL and ADMIN_PASSWORD
npm install
npm run db:setup             # creates tables, loads the catalogue on an empty database
npm run dev
```

Open http://localhost:3000 (redirects to `/sl` or `/en`) and http://localhost:3000/admin.

## Deploy (Vercel + Neon)

1. Import the repository in Vercel.
2. In the project's **Storage** tab, add a Neon Postgres database. It sets `DATABASE_URL`.
3. Add environment variables `ADMIN_PASSWORD` (long, random) and `SESSION_SECRET` (any long random string), and `SITE_URL` (e.g. `https://striparnastripolis.com`).
4. Deploy. The build runs `db:setup` first, which creates the tables and loads the catalogue the first time.

### Online payments (optional)

Without Stripe keys, checkout records the order as "pay on pickup / bank transfer" and nothing is charged. To take card payments, add `STRIPE_SECRET_KEY`, and in Stripe create a webhook to `https://<site>/api/stripe` for `checkout.session.completed`, then add its signing secret as `STRIPE_WEBHOOK_SECRET`. Card orders appear in the admin once paid; stock is taken off at that moment.
