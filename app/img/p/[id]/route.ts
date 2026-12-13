import { sql } from "@/lib/db";
import { staticCover } from "@/lib/covers";

const WIDTHS = [200, 400, 800];

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Exported covers are static files: send the browser there and leave the database alone (Neon transfer, Marc 13 Dec).
  const url = new URL(req.url), id = (await params).id;
  const file = staticCover(`/img/p/${id}?v=${url.searchParams.get("v") || ""}`);
  if (file) return Response.redirect(new URL(Number(url.searchParams.get("w")) && Number(url.searchParams.get("w")) < 800 ? file.replace(/\.[a-z]+$/, ".w400.jpg") : file, url), 308);
  const [row] = await sql<{ mime: string; data: Buffer }[]>`select mime, data from product_images where product_id = ${Number((await params).id) || 0}`;
  if (!row) return new Response("Not found", { status: 404 });
  let body: Buffer = row.data, mime = row.mime;
  // ?w=400: a smaller copy for cards and lists (covers are stored up to 800 px wide).
  const w = Number(new URL(req.url).searchParams.get("w"));
  if (WIDTHS.includes(w) && w < 800) {
    try {
      const sharp = (await import("sharp")).default;
      body = await sharp(row.data).resize({ width: w, withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toBuffer();
      mime = "image/jpeg";
    } catch { /* serve the original */ }
  }
  // The URL carries ?v=<time> and changes with every new photo, so browsers and the CDN can keep it for good.
  return new Response(new Uint8Array(body), { headers: { "content-type": mime, "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
