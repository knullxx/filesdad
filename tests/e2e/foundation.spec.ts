import { expect, test } from "@playwright/test";

test.describe("Phase 2 Foundation Pages", () => {
  test("homepage renders, filters tools, and has no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Free Online File Tools" })).toBeVisible();

    const searchInput = page.getByLabel("Search PDF tools");
    await searchInput.fill("compress");
    await expect(page.getByRole("heading", { name: "Compress PDF" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Merge PDF" })).toHaveCount(0);

    await searchInput.fill("");
    await expect(page.getByRole("heading", { name: "Merge PDF" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("navigation routes and legal pages load cleanly", async ({ page }) => {
    for (const route of ["/pdf-tools/", "/about/", "/privacy-policy/", "/terms-of-service/", "/contact/"]) {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toBeVisible();
    }
  });

  test("mobile menu toggles cleanly on narrow viewport", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Mobile viewport check");
    await page.goto("/");
    const toggle = page.getByRole("button", { name: /open navigation menu/i });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.locator("#mobile-nav-panel")).toBeVisible();
  });
});
