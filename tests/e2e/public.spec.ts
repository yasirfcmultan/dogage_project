import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

function schemaTypes(page: Page) {
  return page.locator('script[type="application/ld+json"]').evaluateAll((scripts) =>
    scripts.map((script) => JSON.parse(script.textContent ?? "{}")["@type"] as string));
}

test("discovers demo listings with keyboard autocomplete and opens the official source", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Android,\s*worth exploring\./i);
  await expect(page.getByRole("heading", { name: "Featured this week" })).toBeVisible();
  const search = page.locator(".desktop-search").getByRole("combobox");
  await search.fill("Antenna");
  await expect(page.getByRole("option", { name: /AntennaPod/ })).toBeVisible();
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/apps\/antennapod$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("AntennaPod");
  const official = page.getByRole("link", { name: "Official source", exact: true });
  await expect(official).toHaveAttribute("href", /^\/api\/downloads\/official\/[a-zA-Z0-9_-]+$/);
  const source = await page.request.get((await official.getAttribute("href"))!, { maxRedirects: 0 });
  expect(source.status()).toBe(303);
  expect(source.headers().location).toBe("https://antennapod.org/download/");
  await expect.poll(() => schemaTypes(page)).toContain("SoftwareApplication");
});

test("filters the catalog by developer and version, then opens game version history", async ({ page }) => {
  await page.goto("/games");
  await page.getByRole("searchbox", { name: "Search", exact: true }).fill("Shattered Pixel");
  await page.getByLabel("Latest app version").fill("4.0.3");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("link", { name: /Shattered Pixel Dungeon/ })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.getByRole("link", { name: /Shattered Pixel Dungeon/ }).click();
  await page.getByRole("link", { name: "All versions" }).click();
  await expect(page).toHaveURL(/\/games\/shattered-pixel-dungeon\/versions$/);
  await expect(page.getByText("Version 4.0.3")).toBeVisible();
});

test("renders the published service and submits a catalog suggestion", async ({ page }) => {
  await page.goto("/services/app-discovery");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Android App Discovery");
  await expect(page.getByRole("heading", { name: "Ask about this service" })).toBeVisible();
  await page.goto("/request-app");
  await page.getByLabel("App or game name").fill("Playwright catalog request");
  await page.getByLabel("Developer or official store URL").fill("https://antennapod.org/");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByRole("status")).toHaveText("Your suggestion has been received.");
});

test("returns crawlable metadata and a custom missing-page experience", async ({ page, request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBeTruthy();
  expect(await sitemap.text()).toContain("/sitemaps/apps.xml");
  const apps = await request.get("/sitemaps/apps.xml");
  expect(await apps.text()).not.toContain("/apps/antennapod");
  const articles = await request.get("/sitemaps/blog.xml");
  expect(await articles.text()).toContain("/blog/how-to-find-an-official-android-app-source");
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("/admin");
  await page.goto("/blog/how-to-find-an-official-android-app-source");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/blog\/how-to-find-an-official-android-app-source$/);
  await expect.poll(() => schemaTypes(page)).toContain("Article");
  const missing = await page.goto("/missing-catalog-entry");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test.describe("mobile navigation and theme", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("switches themes, opens navigation, and keeps the homepage within the viewport", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const theme = page.getByRole("button", { name: "Light mode" });
    await theme.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Open navigation" }).click();
    const mobile = page.getByRole("navigation", { name: "Mobile navigation" });
    await expect(mobile).toBeVisible();
    await mobile.getByRole("link", { name: "Blog" }).click();
    await expect(page).toHaveURL(/\/blog$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
