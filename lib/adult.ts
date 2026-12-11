/**
 * Adult / erotic titles (Marc, 11 Dec): never shown in the home-page opening screen.
 * Matched on author + title so new editions of the same books are caught too.
 * Also left out: Bastien Vivès (author controversy, not promoted on social either).
 */
const ADULT = [
  /\bmanara\b/i,                // Milo Manara (Gullivera…)
  /\bserpieri\b|\bdruuna\b/i,   // Druuna
  /\bbod[eē]\b.*\berotica\b|deadbone erotica/i,
  /\bblack kiss\b/i,            // Howard Chaykin
  /\bsex criminals\b/i,
  /\bsex,? vol/i,               // Joe Casey's "Sex"
  /\bchester 5000\b/i,          // Jess Fink
  /\bripple\b.*\btina\b/i,      // Dave Cooper
  /\bmilky way\b.*|miguel vila/i,
  /\bcrumb\b/i,                 // R. Crumb (Fritz the Cat, sketchbooks)
  /\bmachine sabbath\b/i,       // Ashley Wood pin-ups
  /\bviv[eè]s\b/i,
];

export function isAdult(p: { title: string; author: string }) {
  const s = `${p.author} ${p.title}`;
  return ADULT.some(r => r.test(s));
}
