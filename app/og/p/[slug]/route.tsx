import { ImageResponse } from "next/og";
import { getProduct } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { euro } from "@/lib/format";

export const dynamic = "force-dynamic";

/** 1200×630 link-preview card for a product: the cover on the left, title, author and price on the right.
 *  Facebook, WhatsApp, LinkedIn etc. crop tall covers badly, so the share image is this card. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lang = new URL(req.url).searchParams.get("l") === "en" ? "en" : "sl";
  const p = await getProduct(slug).catch(() => null);
  if (!p) return new Response("Not found", { status: 404 });
  const abs = (u: string) => (/^https?:/.test(u) ? u : `${SITE_URL}${u.startsWith("/") ? "" : "/"}${u}`);
  // Satori draws JPEG/PNG only: read the cover ourselves and pass it as a data URL.
  let cover = "";
  if (p.image_url) {
    try {
      const r = await fetch(abs(p.image_url), { signal: AbortSignal.timeout(8000) });
      const mime = (r.headers.get("content-type") || "").split(";")[0];
      if (r.ok && /^image\/(jpeg|png)$/.test(mime)) cover = `data:${mime};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
    } catch { /* no cover: text-only card */ }
  }
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", background: "#f0ede8", fontFamily: "sans-serif" }}>
        <div style={{ width: 460, height: 630, display: "flex", alignItems: "center", justifyContent: "center", background: "#0f0d0b" }}>
          {cover
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={cover} alt="" style={{ maxWidth: 380, maxHeight: 560, objectFit: "contain", boxShadow: "0 10px 40px rgba(0,0,0,.5)" }} />
            : <div style={{ color: "#e8124f", fontSize: 72, fontWeight: 800 }}>S</div>}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 60px" }}>
          <div style={{ fontSize: 26, color: "#6b645a", marginBottom: 14 }}>{p.author}</div>
          <div style={{ fontSize: p.title.length > 40 ? 52 : 64, fontWeight: 800, color: "#0f0d0b", lineHeight: 1.05 }}>{p.title}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 34, gap: 24 }}>
            <div style={{ fontSize: 44, fontWeight: 800, color: "#e8124f" }}>{euro(p.price_cents, lang)}</div>
          </div>
          <div style={{ marginTop: 48, fontSize: 26, color: "#0f0d0b", fontWeight: 700 }}>Striparna Stripolis</div>
          <div style={{ fontSize: 22, color: "#6b645a" }}>Poljanska 11, Ljubljana · striparnastripolis.com</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } },
  );
}
