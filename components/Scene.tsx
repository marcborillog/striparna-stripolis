// Illustrated shopfront of Poljanska 11 in riso inks.
export function Scene({ sign = "STRIPOLIS" }: { sign?: string }) {
  const inks = ["#ffe23a", "#ff4fa0", "#1f6fd1", "#18a058", "#ff8a3d", "#f3efe6", "#8e5bd6"];
  const spines: string[] = [];
  for (let r = 0; r < 3; r++) {
    let x = 258;
    let i = r * 7;
    while (x < 540) {
      const w = 11 + ((i * 7) % 9);
      const h = 44 + ((i * 13) % 20);
      const tilt = i % 11 === 5 ? ` transform="rotate(-12 ${x} ${238 + r * 66})"` : "";
      spines.push(`<rect x="${x}" y="${238 + r * 66 - h}" width="${w}" height="${h}" fill="${inks[i % inks.length]}" stroke="#141414" stroke-width="1.6"${tilt}/>`);
      x += w + 2;
      i++;
    }
  }
  const html = `
  <defs>
    <pattern id="sc-ht" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.2" fill="#141414" opacity=".2"/></pattern>
    <pattern id="sc-ht2" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.6" fill="#ff4fa0" opacity=".35"/></pattern>
  </defs>
  <rect width="800" height="600" fill="#a8cfee"/>
  <rect width="800" height="600" fill="url(#sc-ht)" opacity=".5"/>
  <rect x="0" y="0" width="800" height="470" fill="#f6d9c2" stroke="#141414" stroke-width="4"/>
  <rect x="0" y="0" width="800" height="470" fill="url(#sc-ht2)"/>
  <g fill="#fff6e8" stroke="#141414" stroke-width="3">
    <rect x="70" y="26" width="90" height="70"/><rect x="230" y="26" width="90" height="70"/><rect x="480" y="26" width="90" height="70"/><rect x="640" y="26" width="90" height="70"/>
  </g>
  <rect x="0" y="108" width="800" height="14" fill="#141414"/>
  <rect x="200" y="136" width="400" height="56" fill="#141414"/>
  <text x="400" y="180" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="44" fill="#ffe23a" letter-spacing="3">${sign}</text>
  <rect x="236" y="204" width="328" height="226" fill="#141414"/>
  <rect x="246" y="212" width="308" height="210" fill="#fff6e8"/>
  ${[0, 1, 2].map(r => `<rect x="248" y="${238 + r * 66}" width="304" height="6" fill="#8a5a2b" stroke="#141414" stroke-width="1.5"/>`).join("")}
  ${spines.join("")}
  <path d="M246 212 L330 212 L270 422 L246 422Z" fill="#fff" opacity=".35"/>
  <rect x="604" y="214" width="120" height="216" fill="#ff4fa0" stroke="#141414" stroke-width="4"/>
  <rect x="620" y="232" width="88" height="80" fill="#fff6e8" stroke="#141414" stroke-width="3"/>
  <text x="664" y="286" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="40" fill="#141414">11</text>
  <circle cx="704" cy="340" r="7" fill="#ffe23a" stroke="#141414" stroke-width="2.5"/>
  <rect x="76" y="214" width="120" height="216" fill="#1f6fd1" stroke="#141414" stroke-width="4"/>
  <rect x="92" y="232" width="88" height="120" fill="#fff6e8" stroke="#141414" stroke-width="3"/>
  <g transform="translate(108 252)"><rect width="56" height="80" fill="#ffe23a" stroke="#141414" stroke-width="2"/><text x="28" y="34" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="15" fill="#141414">TINTA</text><circle cx="28" cy="56" r="12" fill="#ff4fa0" stroke="#141414" stroke-width="2"/></g>
  <rect x="0" y="430" width="800" height="40" fill="#d9c7b4" stroke="#141414" stroke-width="4"/>
  <rect x="0" y="470" width="800" height="130" fill="#7a7a7a"/>
  <rect x="0" y="470" width="800" height="130" fill="url(#sc-ht)"/>
  <g transform="translate(300 330)">
    <path d="M0 100 L14 18 L58 18 L72 100Z" fill="#ffe23a" stroke="#141414" stroke-width="3"/>
    <circle cx="36" cy="0" r="20" fill="#f2c9a0" stroke="#141414" stroke-width="3"/>
    <path d="M15 -8 Q36 -34 57 -8 Q46 -16 36 -14 Q26 -16 15 -8Z" fill="#141414"/>
    <circle cx="29" cy="1" r="2.4" fill="#141414"/><circle cx="43" cy="1" r="2.4" fill="#141414"/>
  </g>
  <g transform="translate(30 408)">
    <path d="M0 62 L6 0 L52 0 L58 62Z" fill="#fff" stroke="#141414" stroke-width="3"/>
    <text x="29" y="26" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="13" fill="#141414">ODPRTO</text>
    <text x="29" y="46" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="12" fill="#ff4fa0">TUDI SOB</text>
  </g>`;
  return <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}
