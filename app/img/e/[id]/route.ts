import { sql } from "@/lib/db";

// Event photos uploaded in /admin/events (used by the newsletter, later the website).
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const [row] = await sql<{ image_mime: string | null; image: Buffer | null }[]>`select image_mime, image from events where id = ${Number((await params).id) || 0}`;
  if (!row?.image) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.image), { headers: { "content-type": row.image_mime || "image/jpeg", "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
