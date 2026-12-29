// Mengambil gambar untuk README dari aplikasi yang sedang berjalan dengan data seeder.
// Pemakaian: node scripts/screenshots.mjs [url] [nama,nama]   (bawaan: http://localhost:3000, semua)
import { chromium } from "@playwright/test";

const baseURL = process.argv[2] ?? "http://localhost:3000";
const SIZES = { desktop: { width: 1440, height: 900 }, tall: { width: 1440, height: 2040 }, phone: { width: 390, height: 844 } };

const SHOTS = [
  { file: "login", path: "/login" },
  { file: "register", path: "/register", fill: true },
  { file: "dashboard", path: "/dashboard", as: "member1", size: "tall" },
  { file: "board", path: "/projects/seed-website", as: "member1", open: "Build the landing page" },
  { file: "board-dark", path: "/projects/seed-website", as: "member1", open: "Set up visitor analytics", dark: true },
  { file: "tasks", path: "/tasks", as: "member1" },
  { file: "calendar", path: "/calendar", as: "member1" },
  { file: "messages", path: "/messages", as: "member1" },
  { file: "goals", path: "/goals", as: "admin" },
  { file: "projects", path: "/projects", as: "admin" },
  { file: "activities", path: "/activities", as: "admin" },
  { file: "admin-users", path: "/admin/users", as: "admin" },
  { file: "phone-board", path: "/projects/seed-website", as: "member1", size: "phone" },
  { file: "phone-task", path: "/projects/seed-website", as: "member1", size: "phone", open: "Build the landing page" },
];
const only = process.argv[3]?.split(",");
const shots = SHOTS.filter(({ file }) => !only || only.includes(file));

const browser = await chromium.launch();
const states = {};
for (const user of ["admin", "member1"]) {
  const context = await browser.newContext({ baseURL });
  const response = await context.request.post("/api/auth/sign-in/email", {
    headers: { origin: baseURL },
    data: { email: `${user}@projectam.com`, password: "Password123!" },
  });
  if (!response.ok()) throw new Error(`Login ${user} gagal: ${response.status()}`);
  states[user] = await context.storageState();
  await context.close();
}

async function capture({ file, path, as, open, fill, dark, size = "desktop" }) {
  const context = await browser.newContext({
    baseURL,
    viewport: SIZES[size],
    storageState: as && states[as],
  });
  if (dark) await context.addCookies([{ name: "theme", value: "dark", url: baseURL }]);
  const page = await context.newPage();
  await page.goto(path, { waitUntil: "networkidle" });
  if (open) {
    await page.getByRole("button", { name: open, exact: true }).click();
    await page.getByText("Created by").waitFor();
    await page.waitForTimeout(400);
  }
  if (fill) {
    await page.getByLabel("Full name").fill("Dewi Lestari");
    await page.getByLabel("Email").fill("dewi@example.com");
    await page.getByLabel("Password", { exact: true }).fill("kopi-hujan-77-senja");
  }
  // Tunggu papan di halaman login selesai bergerak.
  if (!as) await page.waitForTimeout(1200);
  // Sembunyikan tombol alat pengembang Next.js.
  await page.addStyleTag({ content: "nextjs-portal { display: none }" });
  await page.screenshot({ path: `docs/screenshots/${file}.png` });
  await context.close();
}

// Tiga sekaligus, supaya cepat tanpa membebani server.
const queue = [...shots];
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let shot = queue.shift(); shot; shot = queue.shift()) await capture(shot);
  }),
);
await browser.close();
console.log(`${shots.length} gambar tersimpan di docs/screenshots`);
