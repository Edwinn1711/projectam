import { expect, type Page, test } from "@playwright/test";
import { BUDI, fromNewVisitor, PASSWORD } from "./helpers";

test.beforeEach(({ context }) =>
  context.setExtraHTTPHeaders({ "x-forwarded-for": fromNewVisitor()["x-forwarded-for"] }),
);

const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

async function dragTo(page: Page, title: string, target: string) {
  await settled(page);
  const card = (await page.getByRole("button", { name: title }).boundingBox())!;
  const area = (await column(page, target).boundingBox())!;
  await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width / 2, area.y + 120, { steps: 12 });
  await page.mouse.up();
  await settled(page);
}

/** Kartu baru bisa dipegang setelah kolomnya terbuka penuh dan ia selesai terbang. */
const settled = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll("[data-card], .auth-column")].every(
          (element) => element.getAnimations().length === 0,
        ),
      ),
    )
    .toBe(true);

test("kartu login mengikuti formulir: maju saat diisi, kembali saat ditolak, selesai saat berhasil", async ({
  page,
}) => {
  await page.goto("/login");
  const card = (status: string) => column(page, status).getByText("Sign in to Projectam");
  await expect(card("To Do")).toBeVisible();
  await page.getByLabel("Email").fill(BUDI);
  await expect(card("In Progress")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("The email or password is wrong.")).toBeVisible();
  await expect(card("In Progress")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(card("Done")).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("kartu di halaman login mengikuti aturan status yang sama dengan task", async ({ page }) => {
  // Kartu baru bisa diseret setelah JavaScript halaman aktif.
  await page.goto("/login", { waitUntil: "networkidle" });
  await dragTo(page, "Try dropping me straight into Done", "Done");
  await expect(page.getByText("Not yet. A task goes through In Progress before Done.")).toBeVisible();
  await expect(
    column(page, "To Do").getByRole("button", { name: "Try dropping me straight into Done" }),
  ).toBeVisible();

  // Dengan keyboard: satu langkah, lalu satu langkah lagi.
  await page.getByRole("button", { name: "Try dropping me straight into Done" }).focus();
  for (const key of ["Space", "ArrowRight", "Space"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(100);
  }
  await expect(column(page, "In Progress").getByRole("button", { name: "Now Done will take me" })).toBeVisible();
  await dragTo(page, "Now Done will take me", "Done");
  await expect(column(page, "Done").getByRole("button", { name: "One step at a time works" })).toBeVisible();
});

test("register lewat formulir: umpan balik saat mengetik, email ganda, lalu berhasil", async ({ page }) => {
  await page.goto("/login?next=%2Ftasks");
  await page.getByLabel("Email").fill(BUDI);
  await page.getByRole("link", { name: "Register" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  // Email yang sudah diketik ikut terbawa.
  await expect(page.getByLabel("Email")).toHaveValue(BUDI);

  await page.getByLabel("Full name").fill("Dewi Lestari");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("password123");
  await expect(page.getByText("Avoid common words and patterns")).toBeVisible();
  await password.fill("kopi-hujan-77-senja");
  await expect(page.getByText("Strong.")).toBeVisible();
  await page.getByLabel("Confirm password").fill("kopi-teh");
  await expect(page.getByText("Passwords do not match")).toBeVisible();
  await page.getByLabel("Confirm password").fill("kopi-hujan-77-senja");
  await expect(page.getByText("Passwords match")).toBeVisible();

  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("An account with this email already exists.")).toBeVisible();
  await page.getByLabel("Email").fill(`dewi-${Date.now()}@e2e.test`);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/tasks$/);
});

for (const [label, role] of [
  ["Admin", "ADMIN"],
  ["Member", "MEMBER"],
]) {
  test(`tombol demo masuk sebagai ${label}`, async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: new RegExp(`^${label}`) }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const session = await (await page.request.get("/api/auth/get-session")).json();
    expect(session.user.role).toBe(role);
  });
}

test("tanpa animasi jika pengguna memintanya", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/login");
  await page.getByLabel("Email").fill(BUDI);
  await expect(column(page, "In Progress").getByText("Sign in to Projectam")).toBeVisible();
  const moving = await page.evaluate(
    () => document.getAnimations().filter((animation) => !(animation instanceof CSSTransition || animation instanceof CSSAnimation)).length,
  );
  expect(moving).toBe(0);
});

test("setiap kolom login dan register memberi contoh isian", async ({ page }) => {
  const examples = {
    "/login": { Email: "e.g. name@company.com", Password: "Your Projectam password" },
    "/register": {
      "Full name": "e.g. Budi Santoso",
      Email: "e.g. name@company.com",
      Password: "At least 8 characters",
      "Confirm password": "Type the same password again",
    },
  };
  for (const [path, fields] of Object.entries(examples)) {
    await page.goto(path);
    for (const [label, example] of Object.entries(fields)) {
      const control = page.getByLabel(label, { exact: true });
      await expect(control, `${path} ${label}`).toHaveAttribute("placeholder", example);
      // Contoh hanya petunjuk, bukan nilai yang ikut terkirim.
      await expect(control, `${path} ${label}`).toHaveValue("");
    }
  }
});
