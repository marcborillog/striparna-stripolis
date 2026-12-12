/** Search engines stay out until ALLOW_INDEXING=1 is set in Vercel (robots.txt + noindex meta). */
/** Opening hours are shown on the public site (Marc, 12 Dec 2026). SHOW_HOURS=0 hides them again. */
export const SHOW_HOURS = process.env.SHOW_HOURS !== "0";

export const ALLOW_INDEXING = process.env.ALLOW_INDEXING === "1";

/** Card payments only when Stripe is set up AND switched on; until then everything is a free reservation. */
export const ONLINE_PAYMENTS = process.env.ONLINE_PAYMENTS === "1" && Boolean(process.env.STRIPE_SECRET_KEY);

/** Public address of the website. Set SITE_URL in Vercel once the own domain is connected. */
export const SITE_URL = (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");

export const SHOP = {
  name: "Striparna Stripolis",
  street: "Poljanska cesta 11",
  city: "Ljubljana",
  zip: "1000",
  phone: "+386 41 971 641",
  email: "info@striparnastripolis.com",
  instagram: "https://www.instagram.com/striparnastripolis",
  facebook: "https://www.facebook.com/striparnastripolis",
};
