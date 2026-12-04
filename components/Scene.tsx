// Illustrated shopfront of Poljanska 11 in muted inks.
export function Scene({ sign = "STRIPOLIS" }: { sign?: string }) {
  const inks = ["#d9b45a", "#b5462f", "#22344d", "#8fa58a", "#c98f7b", "#efe6d4", "#6b7a8f"];
  const spines: string[] = [];
  for (let r = 0; r < 3; r++) {
    let x = 258;
    let i = r * 7;
    while (x < 540) {
      const w = 11 + ((i * 7) % 9);
      const h = 44 + ((i * 13) % 20);
      const tilt = i % 11 === 5 ? ` transform="rotate(-12 ${x} ${238 + r * 66})"` : "";
      spines.push(`<rect x="${x}" y="${238 + r * 66 - h}" width="${w}" height="${h}" fill="${inks[i % inks.length]}" stroke="#2a2723" stroke-width="1.6"${tilt}/>`);
      x += w + 2;
      i++;
    }
  }
  const html = `
  
  <rect width="800" height="600" fill="#dfe6ec"/>
  
  <rect x="0" y="0" width="800" height="470" fill="#eadccb" stroke="#2a2723" stroke-width="2.5"/>
  
  <g fill="#f7f2e9" stroke="#2a2723" stroke-width="2">
    <rect x="70" y="26" width="90" height="70"/><rect x="230" y="26" width="90" height="70"/><rect x="480" y="26" width="90" height="70"/><rect x="640" y="26" width="90" height="70"/>
  </g>
  <rect x="0" y="108" width="800" height="14" fill="#2a2723"/>
  <rect x="200" y="136" width="400" height="56" fill="#2a2723"/>
  <text x="400" y="180" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="44" fill="#f1e5c8" letter-spacing="6">${sign}</text>
  <rect x="236" y="204" width="328" height="226" fill="#2a2723"/>
  <rect x="246" y="212" width="308" height="210" fill="#f7f2e9"/>
  ${[0, 1, 2].map(r => `<rect x="248" y="${238 + r * 66}" width="304" height="6" fill="#8a6a4b" stroke="#2a2723" stroke-width="1.5"/>`).join("")}
  ${spines.join("")}
  <path d="M246 212 L330 212 L270 422 L246 422Z" fill="#fff" opacity=".35"/>
  <rect x="604" y="214" width="120" height="216" fill="#b5462f" stroke="#2a2723" stroke-width="2.5"/>
  <rect x="620" y="232" width="88" height="80" fill="#f7f2e9" stroke="#2a2723" stroke-width="2"/>
  <text x="664" y="286" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="40" fill="#2a2723">11</text>
  <circle cx="704" cy="340" r="7" fill="#d9b45a" stroke="#2a2723" stroke-width="2.5"/>
  <rect x="76" y="214" width="120" height="216" fill="#22344d" stroke="#2a2723" stroke-width="2.5"/>
  <rect x="92" y="232" width="88" height="120" fill="#f7f2e9" stroke="#2a2723" stroke-width="2"/>
  <g transform="translate(108 252)"><rect width="56" height="80" fill="#d9b45a" stroke="#2a2723" stroke-width="2"/><text x="28" y="34" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="15" fill="#2a2723">TINTA</text><circle cx="28" cy="56" r="12" fill="#b5462f" stroke="#2a2723" stroke-width="2"/></g>
  <rect x="0" y="430" width="800" height="40" fill="#d6c8b6" stroke="#2a2723" stroke-width="2.5"/>
  <rect x="0" y="470" width="800" height="130" fill="#9a958c"/>
  
  <g transform="translate(300 330)">
    <path d="M0 100 L14 18 L58 18 L72 100Z" fill="#d9b45a" stroke="#2a2723" stroke-width="2"/>
    <circle cx="36" cy="0" r="20" fill="#e8c4a2" stroke="#2a2723" stroke-width="2"/>
    <path d="M15 -8 Q36 -34 57 -8 Q46 -16 36 -14 Q26 -16 15 -8Z" fill="#2a2723"/>
    <circle cx="29" cy="1" r="2.4" fill="#2a2723"/><circle cx="43" cy="1" r="2.4" fill="#2a2723"/>
  </g>
  <g transform="translate(30 408)">
    <path d="M0 62 L6 0 L52 0 L58 62Z" fill="#fff" stroke="#2a2723" stroke-width="2"/>
    <text x="29" y="26" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="13" fill="#2a2723">ODPRTO</text>
    <text x="29" y="46" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="12" fill="#b5462f">TUDI SOB</text>
  </g>`;
  return <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}
