import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { MAX_PASSWORD_BYTES } from "@/lib/schemas";
import { db } from "./db";
import { hashPassword, verifyPassword } from "./password";

function provider(prefix: "GOOGLE" | "GITHUB") {
  const clientId = process.env[`${prefix}_CLIENT_ID`];
  const clientSecret = process.env[`${prefix}_CLIENT_SECRET`];
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

const google = provider("GOOGLE");
const github = provider("GITHUB");

/** Provider yang kredensialnya sudah diisi di .env. */
export const enabledProviders = { google: Boolean(google), github: Boolean(github) };

export const auth = betterAuth({
  appName: "Projectam",
  database: prismaAdapter(db, { provider: "postgresql" }),
  advanced: { database: { generateId: false } },
  user: {
    additionalFields: {
      // input: false membuat role tidak bisa dikirim lewat register atau update profil.
      role: { type: "string", required: false, defaultValue: "MEMBER", input: false },
    },
  },
  // Sesi disimpan di database dan dibaca di setiap request (tanpa cookie cache),
  // sehingga perubahan role dan penghapusan user langsung berlaku.
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: MAX_PASSWORD_BYTES,
    password: { hash: hashPassword, verify: verifyPassword },
  },
  socialProviders: { ...(google && { google }), ...(github && { github }) },
  account: {
    accountLinking: {
      // Email yang didaftarkan lewat password belum terbukti milik pendaftarnya.
      // Tanpa syarat ini, orang lain bisa mendaftarkan email korban lebih dulu,
      // lalu ikut masuk ke akun yang sama setelah korban login dengan Google.
      requireLocalEmailVerified: true,
    },
  },
});
