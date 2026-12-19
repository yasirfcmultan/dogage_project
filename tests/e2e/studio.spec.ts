import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;

async function login(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

test("redirects signed-out visitors and protects the catalog export", async ({ page, request }) => {
  const loginResponse = await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to Studio" })).toBeVisible();
  expect(loginResponse?.headers()["content-security-policy"]).toMatch(/script-src[^;]*'nonce-/);
  expect((await request.get("/api/admin/export")).status()).toBe(401);
});

test("creates a draft article, previews it privately and publishes it", async ({ page, context }) => {
  test.skip(!adminEmail || !adminPassword, "Use a seeded disposable administrator.");
  const token = randomUUID().slice(0, 8);
  const title = `Browser QA editorial article ${token}`;
  const slug = `qa-article-${token}`;
  await login(page, adminEmail!, adminPassword!);
  await page.goto("/admin/posts/new?kind=BLOG");
  await page.getByLabel("Post title").fill(title);
  await page.getByLabel("Slug", { exact: true }).fill(slug);
  await page.getByLabel("Short description").fill("A temporary article created by the automated publication test.");
  await page.getByRole("textbox", { name: "Rich-text content" }).fill("Draft text for the browser publication test.");
  await page.getByRole("button", { name: "Create post" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout: 15_000 });
  const edit = page.url();
  const link = await page.getByRole("link", { name: "Preview post" }).getAttribute("href");
  expect(link).toContain("preview=");
  expect((await context.request.get(`/blog/${slug}`)).status()).toBe(404);
  await page.goto(link!);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.goto(edit);
  await page.getByLabel("Publication status").selectOption("PUBLISHED");
  await page.getByRole("button", { name: "Save post", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved post" })).toBeVisible();
  await page.goto(`/blog/${slug}`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.goto(edit);
  await page.getByLabel("Publication status").selectOption("TRASHED");
  await page.getByRole("button", { name: "Save post", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved post" })).toBeVisible();
  expect((await context.request.get(`/blog/${slug}`)).status()).toBe(404);
});

test("rejects Studio administration and export for a contributor", async ({ page, browser }) => {
  test.skip(!adminEmail || !adminPassword, "Use a seeded disposable administrator.");
  const suffix = randomUUID().slice(0, 8);
  const email = `browser-qa-${suffix}@example.test`;
  const password = `QAtest-${randomUUID()}`;
  const account = `Browser QA Contributor ${suffix}`;
  await login(page, adminEmail!, adminPassword!);
  await page.goto("/admin/users");
  await page.getByText("Create a staff account", { exact: true }).click();
  const create = page.locator("details[open]").filter({ hasText: "Create a staff account" });
  await create.getByLabel("Name", { exact: true }).fill(account);
  await create.getByLabel("Email", { exact: true }).fill(email);
  await create.getByLabel("Initial password").fill(password);
  await create.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(account, { exact: false }).first()).toBeVisible();

  const contributor = await browser.newPage();
  try {
    await login(contributor, email, password);
    await expect(contributor.getByRole("link", { name: "User management" })).toHaveCount(0);
    const privatePage = await contributor.goto("/admin/users");
    expect(privatePage?.status()).toBe(403);
    expect((await contributor.request.get("/api/admin/export")).status()).toBe(403);
    await contributor.goto("/admin/posts/new?kind=BLOG");
    await expect(contributor.getByLabel("Publication status")).toHaveCount(0);
  } finally {
    await contributor.close();
    await page.getByText(account, { exact: false }).first().click();
    const staff = page.locator("details[open]").filter({ hasText: account });
    await staff.getByLabel("Account active").uncheck();
    await staff.getByRole("button", { name: "Save changes" }).click();
    await expect(staff.getByRole("status")).toContainText("Saved changes");
  }
});

test("publishes source-backed app and game posts and manages a release", async ({ page }) => {
  test.skip(!adminEmail || !adminPassword, "Use a seeded disposable administrator.");
  test.setTimeout(90_000);
  const suffix = randomUUID().slice(0, 8);
  await login(page, adminEmail!, adminPassword!);
  for (const kind of ["APP", "GAME"]) {
    const prefix = kind === "APP" ? "apps" : "games";
    const slug = `qa-${kind.toLowerCase()}-${suffix}`;
    const title = `Browser QA ${kind.toLowerCase()} ${suffix}`;
    await page.goto(`/admin/posts/new?kind=${kind}`);
    await page.getByLabel("Post title").fill(title);
    await page.getByLabel("Slug", { exact: true }).fill(slug);
    await page.getByLabel("Application name").fill(title);
    await page.getByLabel("Developer", { exact: true }).fill("Droidfield QA");
    await page.getByLabel("Official developer or store URL").fill("https://example.org/");
    await page.getByLabel("Verified source URL").fill("https://example.org/");
    await page.getByLabel("Publication status").selectOption("PUBLISHED");
    await page.getByRole("button", { name: "Create post" }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout: 15_000 });
    const edit = page.url();
    await page.goto(`/${prefix}/${slug}`);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    if (kind === "APP") {
      await page.goto(edit);
      await page.getByRole("link", { name: "Manage versions" }).click();
      await page.getByText("Add a version", { exact: true }).click();
      await page.getByLabel("Version number").fill("1.0.0");
      await page.getByLabel("Release time in UTC").fill("2026-01-01T10:00");
      await page.getByRole("button", { name: "Add version", exact: true }).click();
      await expect(page.getByText(`${title} · 1.0.0`, { exact: false })).toBeVisible();
      await page.goto(`/apps/${slug}/versions`);
      await expect(page.getByText("1.0.0", { exact: false }).first()).toBeVisible();
    }
    await page.goto(edit);
    await page.getByLabel("Publication status").selectOption("TRASHED");
    await page.getByRole("button", { name: "Save post", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved post" })).toBeVisible();
  }
});
