/** Izar Lunaček's books are always signed in the shop (Marc, 12 Dec): show the Signed sticker on them everywhere. */
export const isSigned = (p: { author?: string | null; badge?: string | null }) => p.badge === "signed" || /Luna[čc]ek/i.test(p.author || "");
