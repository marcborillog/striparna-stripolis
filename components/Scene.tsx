// Shopfront of Poljanska 11, drawn in brush ink with flat watercolour washes.
export function Scene({ sign = "STRIPOLIS" }: { sign?: string }) {
  const inks = ["#e8b04a", "#d9542e", "#2b5f86", "#6f8a3a", "#c9875a", "#f6f0e3", "#8a5a7a"];
  const spines: string[] = [];
  for (let r = 0; r < 3; r++) {
    let x = 258;
    let i = r * 7;
    while (x < 540) {
      const w = 11 + ((i * 7) % 9);
      const h = 44 + ((i * 13) % 20);
      const tilt = i % 11 === 5 ? ` transform="rotate(-12 ${x} ${238 + r * 66})"` : "";
      spines.push(`<rect x="${x}" y="${238 + r * 66 - h}" width="${w}" height="${h}" fill="${inks[i % inks.length]}" stroke="#1f1b16" stroke-width="1.6"${tilt}/>`);
      x += w + 2;
      i++;
    }
  }
  const html = `
  <defs>
    <filter id="sc-wob"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
  </defs>
  <rect width="800" height="600" fill="#bcd3de"/>
  <g filter="url(#sc-wob)">
  <rect x="0" y="0" width="800" height="470" fill="#f2d9b0" stroke="#1f1b16" stroke-width="3"/>
  
  <g fill="#f6f0e3" stroke="#1f1b16" stroke-width="3">
    <rect x="70" y="26" width="90" height="70"/><rect x="230" y="26" width="90" height="70"/><rect x="480" y="26" width="90" height="70"/><rect x="640" y="26" width="90" height="70"/>
  </g>
  <rect x="0" y="108" width="800" height="14" fill="#1f1b16"/>
  <rect x="200" y="136" width="400" height="56" fill="#1f1b16"/>
  <text x="400" y="180" text-anchor="middle" font-family="Neue Haas Display, Helvetica Neue, Arial, sans-serif" font-weight="700" font-size="44" fill="#e8b04a" letter-spacing="3">${sign}</text>
  <rect x="236" y="204" width="328" height="226" fill="#1f1b16"/>
  <rect x="246" y="212" width="308" height="210" fill="#f6f0e3"/>
  ${[0, 1, 2].map(r => `<rect x="248" y="${238 + r * 66}" width="304" height="6" fill="#7a5232" stroke="#1f1b16" stroke-width="1.5"/>`).join("")}
  ${spines.join("")}
  <path d="M246 212 L330 212 L270 422 L246 422Z" fill="#fff" opacity=".35"/>
  <rect x="604" y="214" width="120" height="216" fill="#d9542e" stroke="#1f1b16" stroke-width="3"/>
  <rect x="620" y="232" width="88" height="80" fill="#f6f0e3" stroke="#1f1b16" stroke-width="3"/>
  <text x="664" y="286" text-anchor="middle" font-family="Neue Haas Display, Helvetica Neue, Arial, sans-serif" font-weight="700" font-size="40" fill="#1f1b16">11</text>
  <circle cx="704" cy="340" r="7" fill="#e8b04a" stroke="#1f1b16" stroke-width="2.5"/>
  <rect x="76" y="214" width="120" height="216" fill="#2b5f86" stroke="#1f1b16" stroke-width="3"/>
  <rect x="92" y="232" width="88" height="120" fill="#f6f0e3" stroke="#1f1b16" stroke-width="3"/>
  <g transform="translate(108 252)"><rect width="56" height="80" fill="#e8b04a" stroke="#1f1b16" stroke-width="2"/><text x="28" y="34" text-anchor="middle" font-family="Neue Haas Display, Helvetica Neue, Arial, sans-serif" font-weight="700" font-size="15" fill="#1f1b16">TINTA</text><circle cx="28" cy="56" r="12" fill="#d9542e" stroke="#1f1b16" stroke-width="2"/></g>
  <rect x="0" y="430" width="800" height="40" fill="#d9c3a3" stroke="#1f1b16" stroke-width="3"/>
  <rect x="0" y="470" width="800" height="130" fill="#a39886"/>
  
  <g transform="translate(300 330)">
    <path d="M0 100 L14 18 L58 18 L72 100Z" fill="#e8b04a" stroke="#1f1b16" stroke-width="3"/>
    <circle cx="36" cy="0" r="20" fill="#f2c9a0" stroke="#1f1b16" stroke-width="3"/>
    <path d="M15 -8 Q36 -34 57 -8 Q46 -16 36 -14 Q26 -16 15 -8Z" fill="#1f1b16"/>
    <circle cx="29" cy="1" r="2.4" fill="#1f1b16"/><circle cx="43" cy="1" r="2.4" fill="#1f1b16"/>
  </g>
  <g transform="translate(30 408)">
    <path d="M0 62 L6 0 L52 0 L58 62Z" fill="#fff" stroke="#1f1b16" stroke-width="3"/>
    <text x="29" y="26" text-anchor="middle" font-family="Neue Haas Display, Helvetica Neue, Arial, sans-serif" font-weight="700" font-size="13" fill="#1f1b16">ODPRTO</text>
    <text x="29" y="46" text-anchor="middle" font-family="Neue Haas Display, Helvetica Neue, Arial, sans-serif" font-weight="700" font-size="12" fill="#d9542e">TUDI SOB</text>
  </g>
  </g>`;
  return <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}
