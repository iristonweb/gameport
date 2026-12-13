import { test, expect } from "@playwright/test";
test("home loads with hero", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("text=Найди свою")).toBeVisible();
});
test("protected route redirects to login", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/login/);
});