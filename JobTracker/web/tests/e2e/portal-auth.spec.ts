import { expect, test } from "./fixtures";

test("logout requests session termination and hides private navigation", async ({ page }) => {
  let signOutRequested = false;
  await page.route("**/api/auth/signout", async (route) => {
    signOutRequested = true;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Set-Cookie": "authjs.session-token=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax" },
      body: JSON.stringify({ url: "http://localhost:3100/login" }),
    });
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect.poll(() => signOutRequested).toBe(true);
  await expect(page.locator(".side")).toHaveCount(0);
});

test("profile returns to the previous portal page and can update the password", async ({ page }) => {
  await page.goto("/settings");
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "My profile" })).toBeVisible();
  await page.getByRole("button", { name: "← Back" }).click();
  await expect(page).toHaveURL(/\/settings$/);

  await page.goto("/profile");
  await page.getByLabel("Current password").fill("CurrentPassword1!");
  await page.getByLabel("New password", { exact: true }).fill("UpdatedPassword2!");
  await page.getByLabel("Confirm new password", { exact: true }).fill("UpdatedPassword2!");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByText("Password updated successfully.", { exact: true })).toBeVisible();
});
