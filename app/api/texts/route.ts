import { cookies } from "next/headers";
import { revalidateTag } from "next/cache";
import { COOKIE, verifySession } from "@/lib/auth";
import { allTexts, saveTextValues } from "@/lib/texts";

/* The on-page text editor (Marc, 14 Dec 2026): only for someone logged in to the admin. */
export const dynamic = "force-dynamic";
const who = async () => verifySession((await cookies()).get(COOKIE)?.value);

export async function GET() {
  if (!(await who())) return new Response("Forbidden", { status: 403 });
  return Response.json(await allTexts(), { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  if (!(await who())) return new Response("Forbidden", { status: 403 });
  const body = await req.json().catch(() => null) as { lang?: string; values?: Record<string, string> } | null;
  if (!body || (body.lang !== "sl" && body.lang !== "en") || !body.values || typeof body.values !== "object") return new Response("Bad request", { status: 400 });
  const values = Object.fromEntries(Object.entries(body.values).filter(([k, v]) => typeof k === "string" && typeof v === "string").slice(0, 50));
  await saveTextValues(body.lang, values);
  revalidateTag("site");
  return Response.json({ ok: true });
}
