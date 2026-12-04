export type Line = { product_id?: number; request_id?: number; title: string; isbn?: string; qty: number; got?: number };

/** Slovenian for local publishers and our own editions, English for everyone else (Gardners etc.). */
export const mailLang = (supplierName = "") => (/sloven|stripolis|graffit|založb/i.test(supplierName) ? "sl" : "en");

export function orderMail(lines: Line[], lang: "sl" | "en") {
  const list = lines.map(l => `- ${l.title}${l.isbn ? ` (ISBN ${l.isbn})` : ""} × ${l.qty}`).join("\n");
  if (lang === "sl")
    return {
      subject: "Naročilo – Striparna Stripolis",
      body: `Pozdravljeni,\n\nza Striparno Stripolis (Poljanska 11, Ljubljana) bi radi naročili:\n\n${list}\n\nProsimo za potrditev cene, rabata in roka dobave.\n\nLep pozdrav,\nStriparna Stripolis\nPoljanska cesta 11, 1000 Ljubljana · 041 971 641`,
    };
  return {
    subject: "Order – Striparna Stripolis",
    body: `Hello,\n\nStriparna Stripolis (Poljanska 11, Ljubljana, Slovenia) would like to order:\n\n${list}\n\nPlease confirm availability, price and delivery time.\n\nBest regards,\nStriparna Stripolis\nPoljanska cesta 11, 1000 Ljubljana, Slovenia · +386 41 971 641`,
  };
}
