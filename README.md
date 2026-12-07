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
cp .env.example .env.local   # fill in DATABASE_URL and the admin passwords
npm install
npm run db:setup             # creates tables, loads the catalogue on an empty database
npm run dev
```

Open http://localhost:3000 (redirects to `/sl` or `/en`) and http://localhost:3000/admin.

## Deploy (Vercel + Neon)

1. Import the repository in Vercel.
2. In the project's **Storage** tab, add a Neon Postgres database. It sets `DATABASE_URL`.
3. Add environment variables `ADMIN_PASSWORD_IZAR` and `ADMIN_PASSWORD_MARC` (one per person; the login asks who you are) and `SESSION_SECRET` (any long random string), and `SITE_URL` (e.g. `https://striparnastripolis.com`).
4. Deploy. The build runs `db:setup` first, which creates the tables and loads the catalogue the first time.

### Online payments (optional)

Without Stripe keys, checkout records the order as "pay on pickup / bank transfer" and nothing is charged. To take card payments, add `STRIPE_SECRET_KEY`, and in Stripe create a webhook to `https://<site>/api/stripe` for `checkout.session.completed`, then add its signing secret as `STRIPE_WEBHOOK_SECRET`. Card orders appear in the admin once paid; stock is taken off at that moment.

## Going live on the shop's own domain

1. Buy the domain and the shop's email address.
2. Vercel → project `striparna-stripolis` → Settings → Domains → add the domain and follow the DNS steps it shows.
3. Settings → Environment Variables (Production):
   - `SITE_URL` = `https://<the domain>` (used for the sitemap, Google data and Stripe return links)
   - `ADMIN_PASSWORD_IZAR`, `ADMIN_PASSWORD_MARC`, `SESSION_SECRET` (already set on preview; set them for Production too)
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` when Stripe is ready. Webhook URL: `https://<the domain>/api/stripe`, event `checkout.session.completed`.
4. Deploy to production: `vercel deploy --prod` (or merge to `main` once GitHub is connected to Vercel).
5. Google Search Console: add the domain and submit `https://<the domain>/sitemap.xml`. Update the Google Business profile with the new website and hours.

## Stock: one number for the shop and the website

- Online orders take copies off the shelf when placed (or when paid, with Stripe). Cancelling an order in /admin puts them back.
- Sales in the shop: /admin/till (Blagajna). Search, tap Cash or Card, and the website updates at once. Undo puts the copy back.
- Counting the shelves: /admin/inventory/count (Inventura). Type what is on the shelf, save once.
- The website shows "Last copy", "Only N left" and "Sold out". A sold-out book offers a "we'll order it for you" form, which lands in /admin/supply.

## Campaigns

/admin/marketing → Campaigns. A campaign can draft one post per book on the shelf (Izar's line, price, copies left) and shows copies sold and revenue during its dates. Prepared calendars in `db/campaigns/*.json` are loaded once by `scripts/db-setup.mjs`.

## Restock and accounts

- **Restock** (`/admin/supply`): sold-out titles and customer requests are listed under *Missing*. "Add to cart" puts them in that supplier's order cart (any other title can be typed in too). Each cart shows the email ready to go; it is sent from the shop's Zoho mailbox only after ticking the confirmation box. Without `ZOHO_SMTP_USER`/`ZOHO_SMTP_PASS` the cart offers "Open in email app" and "mark as ordered" instead. When the parcel arrives, enter what came and confirm: stock goes up by that amount.
- **Accounts** (`/admin/accounts`): stock value at selling price and at cost, profit if everything sells, sales this month and all time (shop + web). Cost is the price without VAT minus the supplier's discount (editable there), unless a title has its own cost price (Inventory → Edit). VAT defaults to 5 % (books).
