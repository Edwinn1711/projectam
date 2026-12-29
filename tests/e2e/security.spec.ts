import { expect, test } from "@playwright/test";
import {
  BUDI,
  fromNewVisitor,
  headers,
  ORIGIN,
  PASSWORD,
  pdf,
  register,
  SARI,
  signIn,
} from "./helpers";

test("halaman terproteksi mengarah ke login lalu kembali ke tujuan", async ({ page, context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": fromNewVisitor()["x-forwarded-for"] });
  await page.goto("/projects/seed-website?view=members");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Email").fill(BUDI);
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("The email or password is wrong.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/projects\/seed-website\?view=members$/);

  const session = (await context.cookies()).find((cookie) => cookie.name.includes("session_token"));
  expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax" });

  await page.goto("/login");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("semua halaman aplikasi terproteksi", async ({ page }) => {
  for (const path of [
    "/dashboard",
    "/projects",
    "/tasks",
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
    await expect(page, path).toHaveURL(/\/login\?next=/);
  }
});

test("cookie sesi palsu ditolak halaman dan API", async ({ page, context }) => {
  await context.addCookies([{ name: "better-auth.session_token", value: "fake.fake", url: ORIGIN }]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  expect((await page.request.get("/api/projects")).status()).toBe(401);
});

test("API menolak request tanpa sesi dan dari origin lain", async ({ request }) => {
  for (const path of [
    "/api/projects",
    "/api/tasks",
    "/api/tasks/x",
    "/api/tasks/x/comments",
    "/api/attachments/x/download",
    "/api/activities",
    "/api/notifications",
    "/api/search?q=a",
    "/api/admin/users",
  ]) {
    expect((await request.get(path)).status(), path).toBe(401);
  }
  await signIn(request, BUDI);
  const forged = await request.post("/api/projects", {
    headers: { origin: "https://evil.example" },
    data: { name: "x" },
  });
  expect(forged.status()).toBe(403);
});

for (const [provider, host] of [
  ["google", "accounts.google.com"],
  ["github", "github.com"],
] as const) {
  test(`login ${provider} mengarah ke provider dengan state dan callback yang benar`, async ({
    request,
  }) => {
    const response = await request.post("/api/auth/sign-in/social", {
      headers: fromNewVisitor(),
      data: { provider, callbackURL: "/dashboard" },
    });
    const url = new URL((await response.json()).url);
    expect(url.host).toBe(host);
    expect(url.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/callback/${provider}`);
    expect(url.searchParams.get("state")).toBeTruthy();
  });
}

test("tebakan password dan pendaftaran beruntun dibatasi", async ({ request }) => {
  for (const [path, data] of [
    ["/api/auth/sign-in/email", { email: BUDI, password: "guess-guess" }],
    [
      "/api/auth/register",
      { name: "x", email: BUDI, password: PASSWORD, confirmPassword: PASSWORD },
    ],
  ] as const) {
    const visitorHeaders = fromNewVisitor();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 5; attempt++) {
      statuses.push((await request.post(path, { headers: visitorHeaders, data })).status());
    }
    expect(statuses[0], path).not.toBe(429);
    expect(statuses.at(-1), path).toBe(429);
  }
});

test("register membuat sesi, menolak email ganda, dan mengabaikan role", async ({ request }) => {
  const { response, email } = await register(request, "Intruder", { role: "ADMIN" });
  expect(response.status()).toBe(201);
  const session = await (await request.get("/api/auth/get-session")).json();
  expect(session.user).toMatchObject({ email, role: "MEMBER" });

  const data = { name: "x", email: email.toUpperCase(), password: PASSWORD, confirmPassword: PASSWORD };
  const again = await request.post("/api/auth/register", { headers: fromNewVisitor(), data });
  expect(again.status()).toBe(409);
  const mismatch = await request.post("/api/auth/register", {
    headers: fromNewVisitor(),
    data: { ...data, email: "new@e2e.test", confirmPassword: "different" },
  });
  expect(mismatch.status()).toBe(422);

  await request.post("/api/auth/update-user", { headers, data: { role: "ADMIN" } });
  expect((await request.get("/api/admin/users")).status()).toBe(403);
});

test("Member tidak bisa menyentuh project orang lain atau API Admin", async ({ request, page }) => {
  await signIn(request, BUDI);
  const project = "/api/projects/seed-mobile";
  expect((await request.get(project)).status()).toBe(404);
  expect((await request.get(`${project}/tasks`)).status()).toBe(404);
  expect((await request.delete(project, { headers })).status()).toBe(404);
  const promote = await request.patch("/api/admin/users/seed-member1/role", {
    headers,
    data: { role: "ADMIN" },
  });
  expect(promote.status()).toBe(403);

  await signIn(page.request, SARI);
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("validasi upload ditegakkan server dan jawabannya tidak memuat lokasi file", async ({ request }) => {
  await signIn(request, BUDI);
  const { data } = await (await request.get("/api/projects/seed-website/tasks")).json();
  const upload = (file: ReturnType<typeof pdf>) =>
    request.post(`/api/tasks/${data[0].id}/attachments`, { headers, multipart: { file } });

  const script = { ...pdf(), buffer: Buffer.from("<script>alert(1)</script>") };
  expect((await upload(script)).status()).toBe(422);
  expect((await upload({ ...pdf(), name: "proof.exe" })).status()).toBe(422);
  expect((await upload(pdf(2 * 1024 * 1024 + 1))).status()).toBe(422);
  expect((await upload(pdf(5 * 1024 * 1024))).status()).toBe(413);
  const accepted = await upload(pdf(2 * 1024 * 1024));
  expect(accepted.status()).toBe(201);
  expect(await accepted.text()).not.toMatch(/storedName|storagePath/);
});

test("body JSON yang terlalu besar ditolak, termasuk sebelum login", async ({ request }) => {
  const huge = "x".repeat(70 * 1024);
  for (const path of ["/api/auth/register", "/api/auth/sign-in/email"]) {
    const response = await request.post(path, {
      headers: fromNewVisitor(),
      data: { email: BUDI, password: huge },
    });
    expect(response.status(), path).toBe(413);
  }
  await register(request, "Sizer");
  const accepted = await request.post("/api/projects", {
    headers,
    data: { name: "Longest", description: "é".repeat(5000) },
  });
  expect(accepted.status()).toBe(201);
});

test("batas menebak email tidak bisa dilewati lewat pembuatan project", async ({ request }) => {
  await register(request, "Guesser");
  const guess = (batch: number) =>
    request.post("/api/projects", {
      headers,
      data: {
        name: "Guess",
        memberEmails: Array.from({ length: 20 }, (_, i) => `guess-${batch}-${i}@e2e.test`),
      },
    });
  expect((await guess(1)).status()).toBe(422);
  expect((await guess(2)).status()).toBe(429);
});

test("password tidak masuk ke URL jika formulir dikirim sebelum JavaScript aktif", async ({
  browser,
  page: settings,
}) => {
  // Isi Settings baru tampil lewat JavaScript, jadi cukup metode formulirnya yang diperiksa.
  await signIn(settings.request, BUDI);
  await settings.goto("/settings");
  const form = settings.locator("form", { has: settings.getByLabel("Current password") });
  await expect(form).toHaveAttribute("method", "post");

  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const submitted: string[] = [];
  page.on("request", (request) => submitted.push(`${request.method()} ${request.url()}`));

  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    await page.getByLabel("Password", { exact: true }).fill("secret-typed-early");
    await page.getByLabel("Password", { exact: true }).press("Enter");
  }
  await page.waitForLoadState();
  for (const path of ["/login", "/register"]) {
    expect(submitted).toContain(`POST ${ORIGIN}${path}`);
  }
  expect(submitted.join()).not.toContain("secret-typed-early");
  await context.close();
});

test("CSP memblokir skrip sisipan tanpa mengganggu halaman", async ({ page }) => {
  await signIn(page.request, BUDI);
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) violations.push(message.text());
  });
  const response = await page.goto("/dashboard");
  const policy = response!.headers()["content-security-policy"];
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("object-src 'none'");
  const scripts = policy.split("; ").find((rule) => rule.startsWith("script-src"))!;
  expect(scripts).toMatch(/'nonce-[\w+/=]{20,}'/);
  expect(scripts).not.toContain("unsafe");
  expect(response!.headers()["x-powered-by"]).toBeUndefined();

  // Halaman tetap hidup: JavaScript aktif dan tidak ada yang terblokir.
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "New project" })).toBeVisible();
  expect(violations).toEqual([]);

  // Skrip seperti yang disisipkan lewat celah XSS tidak berjalan.
  await page.evaluate(() => {
    const holder = document.createElement("div");
    holder.innerHTML = `<img src="/missing.png" onerror="document.title = 'hacked'">`;
    document.body.append(holder);
  });
  await expect.poll(() => violations.length).toBeGreaterThan(0);
  await expect(page).not.toHaveTitle("hacked");

  // Nonce tidak pernah dipakai ulang, dan halaman tanpa login juga dilindungi.
  const next = (await page.request.get("/help")).headers()["content-security-policy"];
  expect(next).not.toBe(policy);
  await page.context().clearCookies();
  for (const path of ["/login", "/register", "/not-a-page"]) {
    const headers = (await page.request.get(path)).headers();
    expect(headers["content-security-policy"], path).toContain("'nonce-");
  }
});
