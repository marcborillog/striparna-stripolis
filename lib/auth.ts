// Minimal admin session: a signed cookie holding an expiry time.
// Works in both the Node runtime and the middleware (Web Crypto only).
export const COOKIE = "stripolis_admin";
const DAYS = 30;

const enc = new TextEncoder();

async function sign(value: string) {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "dev-secret";
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(value));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function makeSession() {
  const exp = String(Date.now() + DAYS * 864e5);
  return { value: `${exp}.${await sign(exp)}`, maxAge: DAYS * 86400 };
}

export async function verifySession(cookie?: string) {
  if (!cookie) return false;
  const [exp, sig] = cookie.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = await sign(exp);
  if (good.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

export function passwordMatches(given: string) {
  const want = process.env.ADMIN_PASSWORD || "";
  if (!want || given.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
