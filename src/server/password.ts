import bcrypt from "bcrypt";
import { MAX_PASSWORD_BYTES } from "@/lib/schemas";
import { invalid } from "./errors";

const COST = 12;

export async function hashPassword(password: string): Promise<string> {
  // Tanpa penolakan ini, bcrypt diam-diam membuang byte setelah ke-72.
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    throw invalid("Password is too long (72 bytes at most)");
  }
  return bcrypt.hash(password, COST);
}

export function verifyPassword(input: { hash: string; password: string }): Promise<boolean> {
  return bcrypt.compare(input.password, input.hash);
}
