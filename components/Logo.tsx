export function LogoMark() {
  // Round seal: shop name around a speech bubble with an S.
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <defs><path id="seal-ring" d="M50 50 m-36 0 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0" /></defs>
      <circle cx="50" cy="50" r="48" fill="#f0ede8" stroke="#1f1f1f" strokeWidth="3" />
      <circle cx="50" cy="50" r="27" fill="none" stroke="#1f1f1f" strokeWidth="1.5" />
      <text fontFamily="'DM Mono', monospace" fontSize="10.5" fontWeight="500" letterSpacing="1.6" fill="#1f1f1f">
        <textPath href="#seal-ring">STRIPARNA · STRIPOLIS · LJUBLJANA ·</textPath>
      </text>
      <path d="M50 32c-10 0-17 6-17 14 0 5 3 9 8 12l-2 8 9-6h2c10 0 17-6 17-14s-7-14-17-14z" fill="#e06d2d" stroke="#1f1f1f" strokeWidth="2" strokeLinejoin="round" />
      <text x="50" y="53" textAnchor="middle" fontFamily="'Bebas Neue', Impact, sans-serif" fontSize="20" fill="#1f1f1f">S</text>
    </svg>
  );
}
