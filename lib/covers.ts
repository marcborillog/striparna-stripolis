import manifest from "./covers.json";

/** Our own covers live in the database (product_images) and are also exported to static files in
 *  public/covers/p (scripts/export-covers.mjs), so the website serves them from Vercel and not from Neon
 *  (Marc, 13 Dec 2026: Neon's free monthly network transfer ran out). A cover changed since the last export
 *  has a new ?v= and is not in the list yet, so it still comes from the database until the next export. */
const files = manifest as Record<string, string>;

/** The static file for /img/p/<id>?v=<version>, if it has been exported. */
export function staticCover(src: string): string | null {
  const m = /^\/img\/p\/(\d+)\?v=(\d+)/.exec(src);
  return (m && files[`${m[1]}-${m[2]}`]) || null;
}

/** The address to use for a cover at a given width (cards 400, big pictures 800). */
export function coverSrc(src: string, w: 400 | 800 = 400): string {
  if (!src.startsWith("/img/p/")) return src;
  const file = staticCover(src);
  if (file) return w < 800 ? file.replace(/\.[a-z]+$/, ".w400.jpg") : file;
  return `${src}${src.includes("?") ? "&" : "?"}w=${w}`;
}
