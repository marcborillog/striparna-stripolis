// The gift ideas page's texts (defaults; editable in Admin → Texts).
export const GIFTS = {
  sl: {
    h1: "Darila za ljubitelje stripov",
    intro: "Strip je darilo, ki ga preberejo večkrat. Tu so naše ideje, vse na zalogi. Naroči na spletu in prevzemi v Striparni Stripolis na Poljanski 11 brezplačno, ali pa ti ga pošljemo (po Sloveniji 4,50 €, oddamo v 1–3 delovnih dneh). Ne veš, kaj izbrati? Pridi v štacuno, pa ti pomagamo.",
    surprise: ["Darilo-presenečenje", "Ne veš, kaj bere? Napiši nam, za koga je, mi pa izberemo strip in ga zapečatimo v ovojnico."],
    cheap: ["Do 15 €", "Za malo denarja veliko branja."],
    kids: ["Za otroke", "Stripi, ob katerih otroci vzljubijo branje."],
    sl: ["V slovenščini", "Domači avtorji in najboljši prevodi."],
    picks: ["Naša priporočila", "Stripi, ki jih na polici najraje priporočamo."],
    more: "Poglej vse",
    who: "Za koga je darilo?",
    n: (k: number) => `${k} ${k === 1 ? "strip" : k === 2 ? "stripa" : k < 5 ? "stripi" : "stripov"}`,
    pick: "Izberi",
  },
  en: {
    h1: "Comic gift ideas",
    intro: "A comic is a gift people read more than once. Here are our ideas, all in stock. Order online and pick up for free at Striparna Stripolis, Poljanska 11, or we post it to you (€4.50 within Slovenia, sent within 1–3 working days). Not sure what to pick? Come to the shop and we'll help.",
    surprise: ["Surprise gift", "Not sure what they read? Tell us who it's for, and we pick a comic and seal it in an envelope."],
    cheap: ["Under €15", "Small gifts, big stories."],
    kids: ["For kids", "Comics that make kids fall in love with reading."],
    sl: ["In Slovenian", "Slovenian authors and the best translations."],
    picks: ["Our picks", "The comics we most like to recommend."],
    more: "See all",
    who: "Who is the gift for?",
    n: (k: number) => `${k} ${k === 1 ? "comic" : "comics"}`,
    pick: "Choose it",
  },
};
