import "dotenv/config";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("TEST_DATABASE_URL belum diisi di .env");
const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 20_000,
  // Tiap test memakai data sendiri atau hanya membaca data seeder, jadi aman berjalan bersamaan.
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure", ...devices["Desktop Chrome"] },
  webServer: {
    // Memakai build produksi dan database test yang diisi ulang oleh seeder.
    command: "npx prisma migrate deploy && npx prisma db seed && npx next start -p 3100",
    url: `${baseURL}/login`,
    timeout: 60_000,
    env: {
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_URL: baseURL,
      // Nilai palsu: test hanya memeriksa URL pengalihan, tidak pernah menghubungi provider.
      GOOGLE_CLIENT_ID: "e2e-client-id",
      GOOGLE_CLIENT_SECRET: "e2e-client-secret",
      GITHUB_CLIENT_ID: "e2e-client-id",
      GITHUB_CLIENT_SECRET: "e2e-client-secret",
      DEMO_LOGIN: "true",
      UPLOAD_DIR: path.join(tmpdir(), "projectam-e2e-uploads"),
    },
  },
});
