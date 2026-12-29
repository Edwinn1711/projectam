import { AppError } from "./errors";

// Penghitung di memori proses. Cukup untuk satu server. Untuk beberapa server,
// pindahkan ke penyimpanan bersama seperti Redis.
const hits = new Map<string, { count: number; resetAt: number }>();

/** Batas menebak email mana yang punya akun, dipakai bersama oleh semua endpoint yang menambah anggota. */
export const MEMBER_LOOKUP = { name: "add-member", perMinute: 20 };

export function assertWithinLimit(
  key: string,
  max: number,
  { cost = 1, windowMs = 60_000, now = Date.now() } = {},
) {
  if (hits.size > 10_000) {
    for (const [oldKey, entry] of hits) if (entry.resetAt <= now) hits.delete(oldKey);
  }
  let entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    hits.set(key, entry);
  }
  entry.count += cost;
  if (entry.count > max) {
    throw new AppError(429, "RATE_LIMITED", "Too many requests. Wait a moment, then try again.");
  }
}
