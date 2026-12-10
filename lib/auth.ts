// Minimal admin session: a signed cookie holding who logged in and an expiry time.
// Works in both the Node runtime and the middleware (Web Crypto only).
export const COOKIE = "stripolis_admin";
// Browsers cap cookies at 400 days; the middleware renews the session on every admin visit,
// so it only ends on logout (or after 400 days without opening the admin).
export const DAYS = 400;

const enc = new TextEncoder();

async function sign(value: string) {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "dev-secret";
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(value));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");
}

/** People who can log in. Each has a password in Vercel: ADMIN_PASSWORD_IZAR, ADMIN_PASSWORD_MARC. */
export const ADMINS = ["Izar", "Marc"] as const;
export type Admin = (typeof ADMINS)[number];
export const isAdmin = (x: string): x is Admin => (ADMINS as readonly string[]).includes(x);

export async function makeSession(user: Admin) {
  const exp = String(Date.now() + DAYS * 864e5);
  return { value: `${user}.${exp}.${await sign(`${user}.${exp}`)}`, maxAge: DAYS * 86400 };
}

/** Returns who is logged in, or null. */
export function sessionDaysLeft(cookie?: string) {
  const exp = Number(cookie?.split(".")[1] || 0);
  return (exp - Date.now()) / 864e5;
}

export async function verifySession(cookie?: string): Promise<Admin | null> {
  if (!cookie) return null;
  const [user, exp, sig] = cookie.split(".");
  if (!user || !exp || !sig || !isAdmin(user) || Number(exp) < Date.now()) return null;
  const good = await sign(`${user}.${exp}`);
  if (good.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? user : null;
}

export function passwordMatches(user: Admin, given: string) {
  const want = (user === "Izar" ? process.env.ADMIN_PASSWORD_IZAR : process.env.ADMIN_PASSWORD_MARC || process.env.ADMIN_PASSWORD) || "";
  if (!want || given.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
