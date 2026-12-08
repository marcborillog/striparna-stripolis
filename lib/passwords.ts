import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { sql } from "@/lib/db";
import { passwordMatches, type Admin } from "@/lib/auth";

// A password changed in the admin is stored hashed (scrypt) in settings and wins over the one in Vercel.
const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const key = (user: Admin) => `password:${user}`;

export async function checkPassword(user: Admin, given: string) {
  const [row] = await sql<{ value: { salt: string; hash: string } }[]>`select value from settings where key = ${key(user)}`;
  if (!row) return passwordMatches(user, given);
  const want = Buffer.from(row.value.hash, "hex");
  const got = await scrypt(given, Buffer.from(row.value.salt, "hex"), want.length);
  return timingSafeEqual(want, got);
}

export async function setPassword(user: Admin, pw: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 32);
  const value = { salt: salt.toString("hex"), hash: hash.toString("hex") };
  await sql`insert into settings values (${key(user)}, ${sql.json(value)}) on conflict (key) do update set value = excluded.value`;
}
