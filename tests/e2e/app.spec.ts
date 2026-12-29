import { expect, type Page, test } from "@playwright/test";
import {
  ADMIN,
  BUDI,
  headers,
  makeProject,
  ORIGIN,
  pdf,
  register,
  SARI,
  signIn,
} from "./helpers";

const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

async function dragTo(page: Page, title: string, target: string) {
  const card = (await page.getByRole("button", { name: title, exact: true }).boundingBox())!;
  const area = (await column(page, target).boundingBox())!;
  await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width / 2, area.y + 60, { steps: 12 });
  await page.mouse.up();
  // Tunggu animasi lepas selesai sebelum kartu bisa dipegang lagi.
  await expect(page.locator("[data-lifted]")).toHaveCount(0);
}

test("alur lengkap: project, anggota, task dengan lampiran, komentar, sampai Done", async ({
  page,
  playwright,
}) => {
  test.setTimeout(45_000);
  await register(page.request, "Pemilik");
  await page.goto("/dashboard");

  await page.getByRole("button", { name: "Create Now" }).click();
  await expect(page.getByText("Project title is required")).toBeVisible();
  await page.getByLabel("Project title").fill("E2E project");
  await page.getByLabel("Start date").fill("2099-02-01");
  await page.getByLabel("Due date").fill("2099-01-01");
  await page.getByLabel("Add team member").fill("nobody@e2e.test");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Create Now" }).click();
  await expect(page.getByText("Due date must be on or after the start date")).toBeVisible();
  await page.getByLabel("Due date").fill("2099-03-01");
  await page.getByRole("button", { name: "Create Now" }).click();
  await expect(page.getByText("No account uses nobody@e2e.test")).toBeVisible();
  await page.getByRole("button", { name: "Remove nobody@e2e.test" }).click();
  await page.getByLabel("Add team member").fill(SARI);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Create Now" }).click();
  await expect(page.getByText("E2E project created")).toBeVisible();
  await page.getByRole("link", { name: "E2E project" }).first().click();
  await expect(page.getByText("No tasks yet")).toBeVisible();

  await page.getByRole("button", { name: "Add the first task" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Project", { exact: true })).toHaveValue(/.+/);
  await dialog.getByRole("button", { name: "Create task" }).click();
  await expect(dialog.getByText("Title is required")).toBeVisible();
  await dialog.getByLabel("Task title").fill("E2E task");
  await dialog.getByLabel("Description").fill("Task body");
  await dialog.getByLabel("Assignee").selectOption({ label: "Sari Wulandari" });
  await dialog.getByLabel("Due date").fill("2020-01-01");
  await dialog.getByRole("button", { name: "Create task" }).click();
  await expect(dialog.getByText("Due date cannot be earlier than today")).toBeVisible();
  await dialog.getByLabel("Due date").fill("2099-01-01");
  await dialog.locator("input[type=file]").setInputFiles(pdf());
  await dialog.getByRole("button", { name: "Create task" }).click();

  await page.getByRole("button", { name: "E2E task", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Task details" });
  await expect(panel.getByText("proof.pdf")).toBeVisible();
  const taskId = new URL(page.url()).searchParams.get("task")!;

  const jump = await page.request.patch(`/api/tasks/${taskId}/status`, {
    headers,
    data: { status: "DONE" },
  });
  expect(jump.status()).toBe(409);
  await panel.getByRole("button", { name: "Move to In Progress" }).click();
  await panel.getByRole("button", { name: "Move to Done" }).click();
  await expect(panel.getByText("This task is finished.")).toBeVisible();
  await expect(column(page, "Done").getByRole("button", { name: "E2E task" })).toBeVisible();

  await panel.getByRole("tab", { name: /Messages/ }).click();
  await panel.getByLabel("Write a message").fill("Looks good");
  await panel.getByLabel("Write a message").press("Enter");
  await expect(panel.getByRole("tab", { name: "Messages (1)" })).toBeVisible();
  await expect(panel.getByText("Looks good")).toBeVisible();

  await page.goto(`/tasks/${taskId}`);
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download proof.pdf" }).click();
  expect((await downloading).suggestedFilename()).toBe("proof.pdf");

  // Tautan unduhan yang sama tidak berguna bagi bukan anggota.
  const href = await page.getByRole("link", { name: "Download proof.pdf" }).getAttribute("href");
  const stranger = await playwright.request.newContext({ baseURL: ORIGIN });
  expect((await stranger.get(href!)).status()).toBe(401);
  await register(stranger, "Stranger");
  expect((await stranger.get(href!)).status()).toBe(404);
  await stranger.dispose();
});

test("seret kartu: lompatan ditolak dan kembali, langkah berikutnya tersimpan", async ({ page }) => {
  const { projectId } = await makeProject(page.request);
  await page.goto(`/projects/${projectId}`);

  await dragTo(page, "Movable task", "Done");
  await expect(page.getByText("A task cannot move from To Do to Done")).toBeVisible();
  await expect(column(page, "To Do").getByRole("button", { name: "Movable task" })).toBeVisible();

  await dragTo(page, "Movable task", "In Progress");
  await expect(page.getByText("Moved to In Progress")).toBeVisible();
  await page.reload();
  await expect(
    column(page, "In Progress").getByRole("button", { name: "Movable task" }),
  ).toBeVisible();
});

test("kartu kembali ke kolom awal jika server menolak", async ({ page }) => {
  const { projectId, taskId } = await makeProject(page.request);
  await page.goto(`/projects/${projectId}`);
  await page.route(`**/api/tasks/${taskId}/status`, (route) =>
    route.fulfill({ status: 409, json: { error: { code: "X", message: "Rejected by the server" } } }),
  );
  await dragTo(page, "Movable task", "In Progress");
  await expect(page.getByText("Rejected by the server")).toBeVisible();
  await expect(column(page, "To Do").getByRole("button", { name: "Movable task" })).toBeVisible();
});

test("kartu bisa dipindah dengan keyboard", async ({ page }) => {
  const { projectId } = await makeProject(page.request);
  await page.goto(`/projects/${projectId}`);
  await page.getByRole("button", { name: "Movable task", exact: true }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByText("Movable task is over To Do.")).toBeAttached();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Movable task is over In Progress.")).toBeAttached();
  await page.keyboard.press("Space");
  await expect(page.getByText("Moved to In Progress")).toBeVisible();
});

test("pencarian dan filter tersimpan di URL", async ({ page }) => {
  await signIn(page.request, BUDI);
  await page.goto("/tasks");
  const rows = page.getByRole("table").getByRole("row");
  await expect(rows).toHaveCount(8);
  await page.getByPlaceholder("Search tasks").fill("contact form");
  await expect(page).toHaveURL(/q=contact/);
  await expect(rows).toHaveCount(3);
  await page.reload();
  await expect(page.getByPlaceholder("Search tasks")).toHaveValue("contact form");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows).toHaveCount(8);
  await page.getByLabel("Status").selectOption("DONE");
  await expect(rows).toHaveCount(3);
  await page.getByLabel("Assignee").selectOption({ label: "Sari Wulandari" });
  await expect(rows).toHaveCount(2);
  await page.getByPlaceholder("Search tasks").fill("zzz");
  await expect(page.getByText("No task matches these filters")).toBeVisible();
});

test("pencarian global hanya menemukan data yang boleh dilihat", async ({ page }) => {
  await signIn(page.request, BUDI);
  await page.goto("/help");
  const box = page.getByRole("searchbox", { name: "Search projects and tasks" });
  await box.fill("stock");
  await expect(page.getByText(/No project or task matches/)).toBeVisible();
  await box.fill("landing");
  await page.getByRole("link", { name: /Build the landing page/ }).click();
  await expect(page.getByRole("heading", { name: "Build the landing page", level: 1 })).toBeVisible();
});

test("notifikasi membuka task yang dimaksud", async ({ page, playwright }) => {
  const { projectId, taskId } = await makeProject(page.request);
  const partner = await playwright.request.newContext({ baseURL: ORIGIN });
  const { email } = await register(partner, "Partner");
  await page.request.post(`/api/projects/${projectId}/members`, { headers, data: { email } });
  const sent = await partner.post(`/api/tasks/${taskId}/comments`, {
    headers,
    data: { content: "Ping" },
  });
  expect(sent.status()).toBe(201);
  await partner.dispose();

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Notifications, 1 unread" }).click();
  await page.getByRole("button", { name: /Partner: Ping/ }).click();
  await expect(page).toHaveURL(new RegExp(`/tasks/${taskId}$`));
  await expect(page.getByRole("button", { name: "Notifications", exact: true })).toBeVisible();
});

test("perubahan role oleh Admin berlaku pada sesi yang sedang berjalan", async ({
  page,
  playwright,
}) => {
  const member = await playwright.request.newContext({ baseURL: ORIGIN });
  const { email } = await register(member, "Candidate");
  expect((await member.get("/api/admin/users")).status()).toBe(403);

  await signIn(page.request, ADMIN);
  await page.goto(`/admin/users?q=${encodeURIComponent(email)}`);
  const actions = page.getByRole("button", { name: "Actions for Candidate" });
  await actions.click();
  await page.getByRole("menuitem", { name: "Make Admin" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Make Admin" }).click();
  await expect(page.getByText("Candidate is now an Admin")).toBeVisible();
  expect((await member.get("/api/admin/users")).status()).toBe(200);

  await page.reload();
  await actions.click();
  await page.getByRole("menuitem", { name: "View details" }).click();
  await expect(page.getByRole("dialog").getByText("Email and password")).toBeVisible();
  await page.reload();
  await actions.click();
  await page.getByRole("menuitem", { name: "Delete user" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete user" }).click();
  await expect(page.getByText("No user matches")).toBeVisible();
  expect((await member.get("/api/admin/users")).status()).toBe(401);
  await member.dispose();
});

test("mode gelap dan sidebar ringkas bertahan setelah muat ulang", async ({ page }) => {
  await signIn(page.request, BUDI);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /light and dark/ }).click();
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
});

test("semua halaman terbuka di layar ponsel tanpa geser mendatar atau error", async ({ page }) => {
  test.setTimeout(45_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.setViewportSize({ width: 360, height: 740 });
  const fits = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
    expect(await fits(), path).toBe(true);
  }
  await signIn(page.request, ADMIN);
  const { data } = await (await page.request.get("/api/tasks")).json();
  for (const path of [
    "/dashboard",
    "/projects",
    "/projects/seed-website",
    "/projects/seed-website?view=table",
    "/projects/seed-website?view=calendar",
    "/projects/seed-website?view=files",
    "/projects/seed-website?view=members",
    "/projects/seed-website/settings",
    "/tasks",
    `/tasks/${data[0].id}`,
    "/activities",
    "/messages",
    "/team-members",
    "/calendar",
    "/goals",
    "/settings",
    "/help",
    "/admin/users",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }), path).toBeAttached();
    expect(await fits(), path).toBe(true);
  }
  expect(errors).toEqual([]);

  // Di ponsel, navigasi dan detail task muncul sebagai laci.
  await page.goto("/projects/seed-website");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Goals" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Write the service page copy" }).click();
  await expect(page.getByRole("dialog").getByText("Created by")).toBeVisible();
});

test("halaman Members muat di ponsel 320 px", async ({ page }) => {
  await signIn(page.request, ADMIN);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/projects/seed-website?view=members");
  await expect(page.getByLabel("Add a member by email")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("isian di layar sentuh berukuran 16px supaya iPhone tidak memperbesar layar", async ({
  browser,
}) => {
  // Lebar tablet, karena batasnya jenis layar dan bukan lebarnya.
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  await signIn(context.request, ADMIN);
  const page = await context.newPage();
  for (const path of ["/tasks", "/projects/seed-website/settings", "/admin/users", "/messages", "/settings"]) {
    await page.goto(path);
    await expect(page.locator("main").locator("input, select, textarea").first(), path).toBeVisible();
    const sizes = await page
      .locator("input:not([type=checkbox], [type=radio], [type=file]), select, textarea")
      .evaluateAll((controls) => controls.map((control) => parseFloat(getComputedStyle(control).fontSize)));
    expect(Math.min(...sizes), path).toBeGreaterThanOrEqual(16);
  }
  await context.close();
});

test("tabel di ponsel menampilkan semua hal penting tanpa digeser", async ({ page }) => {
  await signIn(page.request, ADMIN);
  await page.setViewportSize({ width: 360, height: 740 });
  const noScroll = () =>
    page
      .locator('[data-slot="table-container"]')
      .evaluate((container) => container.scrollWidth <= container.clientWidth);

  await page.goto("/admin/users");
  const user = page.getByRole("row", { name: /member1@projectam\.com/ });
  await expect(user.getByText("Member", { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(user.getByRole("button", { name: "Actions for Budi Santoso" })).toBeInViewport({ ratio: 1 });
  expect(await noScroll()).toBe(true);

  await page.goto("/tasks");
  const task = page.getByRole("row", { name: /Write the service page copy/ });
  for (const text of ["To Do", "Medium", "Sari Wulandari"]) {
    await expect(task.getByText(text).filter({ visible: true }), text).toHaveCount(1);
  }
  expect(await noScroll()).toBe(true);
});

test("dashboard di ponsel dimulai dari statistik, dan formulir project dibuka lewat tombol", async ({
  page,
}) => {
  await signIn(page.request, BUDI);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/dashboard");
  const title = page.getByLabel("Project title");
  await expect(title).toBeHidden();
  await expect(page.getByRole("link", { name: /Total projects/ })).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "New project" }).click();
  await expect(title).toBeVisible();
  await expect(page.getByRole("heading", { name: "Project info" })).toBeVisible();

  // Pilihan di ponsel tidak membuat formulir panjang muncul lagi, dan laptop tetap membukanya.
  await page.reload();
  await expect(page.getByRole("button", { name: "New project" })).toBeVisible();
  await expect(title).toBeHidden();
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(title).toBeVisible();
  await expect(page.getByRole("button", { name: "New project" })).toBeHidden();
});

test("filter di ponsel dilipat ke satu tombol dan jumlah yang aktif tetap terlihat", async ({ page }) => {
  await signIn(page.request, ADMIN);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/projects/seed-website");
  const status = page.getByLabel("Status", { exact: true });
  const toggle = page.getByRole("button", { name: /^Filters/ });
  await expect(status).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: "Test the contact form on phones" })).toBeInViewport();

  await toggle.click();
  await status.selectOption("DONE");
  await expect(page).toHaveURL(/status=DONE/);
  await expect(toggle).toHaveAccessibleName("Filters 1 active");
  await toggle.click();
  await expect(status).toBeHidden();
  // Tombol "Clear filters" turun ke baris berikutnya, bukan menjepit kolom pencarian.
  const search = (await page.getByLabel("Search tasks").boundingBox())!;
  expect(search.width).toBeGreaterThan(140);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).not.toHaveURL(/status=/);

  // Dua pilihan tidak perlu dilipat, dan di laptop semua filter langsung terlihat.
  await page.goto("/admin/users");
  await expect(page.getByLabel("Role", { exact: true })).toBeVisible();
  await expect(toggle).toHaveCount(0);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/projects/seed-website");
  await expect(status).toBeVisible();
  await expect(toggle).toBeHidden();
});
