import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // process.env, bukan env(): `prisma generate` harus tetap jalan tanpa .env.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
