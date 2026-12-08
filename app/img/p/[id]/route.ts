import { sql } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const [row] = await sql<{ mime: string; data: Buffer }[]>`select mime, data from product_images where product_id = ${Number((await params).id) || 0}`;
  if (!row) return new Response("Not found", { status: 404 });
  // The URL carries ?v=<time> and changes with every new photo, so it can be cached for good.
  return new Response(new Uint8Array(row.data), { headers: { "content-type": row.mime, "cache-control": "public, max-age=31536000, immutable" } });
}
