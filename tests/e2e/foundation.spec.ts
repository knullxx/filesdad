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
    await expect(
      page.getByRole("heading", { name: "Free Online File Tools" }),
    ).toBeVisible();
    await expect(page.locator('input[type="file"]')).toHaveCount(0);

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

  test("theme toggle switches between light and dark modes and persists selection", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(lightBg).toBe("rgb(255, 255, 255)");

    const darkBtn = page.getByRole("button", { name: /switch to dark mode/i });
    await expect(darkBtn).toBeVisible();
    await darkBtn.click();

    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe("rgb(25, 25, 25)");

    // Reload and verify persistence across navigation
    await page.goto("/compress-pdf/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe("rgb(25, 25, 25)");

    const lightBtn = page.getByRole("button", { name: /switch to light mode/i });
    await lightBtn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});
