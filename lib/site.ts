/** Public address of the website. Set SITE_URL in Vercel once the own domain is connected. */
export const SITE_URL = (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");

export const SHOP = {
  name: "Striparna Stripolis",
  street: "Poljanska cesta 11",
  city: "Ljubljana",
  zip: "1000",
  phone: "+386 41 971 641",
  email: "stripolislovenija@gmail.com",
  instagram: "https://www.instagram.com/stripolisstacuna",
  facebook: "https://www.facebook.com/striparna",
};
