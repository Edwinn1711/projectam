import "dotenv/config";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

const testDatabase = process.env.TEST_DATABASE_URL;
if (!testDatabase) throw new Error("TEST_DATABASE_URL belum diisi di .env");
if (testDatabase === process.env.DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL harus berbeda dari DATABASE_URL, karena isinya dihapus.");
}

export default defineConfig({
  resolve: { alias: { "@": path.resolve("src") } },
  test: {
    include: ["tests/{unit,integration}/**/*.test.ts"],
    globalSetup: "tests/global-setup.ts",
    // Semua file berbagi satu database test.
    fileParallelism: false,
    env: {
      DATABASE_URL: testDatabase,
      UPLOAD_DIR: path.join(tmpdir(), "projectam-test-uploads"),
    },
  },
});
