import { expect, test } from "@playwright/test";

test.describe("SD1: sample data through the UI", () => {
  test("loading twice never duplicates; removing leaves the empty state", async ({ page }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: "Load sample data" }).click();
    await expect(page.getByTestId("toast")).toHaveText("Loaded 18 sample applications.");
    await page.getByRole("button", { name: "Load sample data" }).click();
    await expect(page.getByTestId("toast")).toHaveText("Sample data is already loaded.");

    await page.getByRole("link", { name: "Today" }).click();
    await expect(page.getByTestId("tile-Applied").locator("b")).toHaveText("8");
    await expect(page.getByTestId("tile-Offer").locator("b")).toHaveText("2");

    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Remove sample data" }).click();
    await expect(page.getByTestId("toast")).toContainText("Removed 18 sample records. Your own jobs were kept.");

    await page.getByRole("link", { name: "Today" }).click();
    await expect(page.getByRole("heading", { name: "Start your job search here" })).toBeVisible();
  });
});

test.describe("Clear all records", () => {
  test("asks in an in-app dialog, then offers Undo", async ({ page }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: "Load sample data" }).click();
    await page.getByRole("button", { name: "Clear all records" }).click();
    const dialog = page.getByRole("dialog", { name: "Clear all records?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Clear all" }).click();
    await expect(page.getByTestId("toast")).toContainText("All records cleared.");
    await page.getByRole("button", { name: "Undo" }).click();

    await page.getByRole("link", { name: "Today" }).click();
    await expect(page.getByTestId("tile-Applied").locator("b")).toHaveText("8");
  });
});

test.describe("Theme", () => {
  test("dark theme is remembered on this device", async ({ page }) => {
    await page.goto("/settings");
    await page.getByLabel("Theme").selectOption("dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByLabel("Theme")).toHaveValue("dark");
  });
});

test.describe("O1 (milestone 1 part): offline", () => {
  test("after one visit the app opens with no internet and shows Offline", async ({ page, context }) => {
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Good morning, Madhavi" })).toBeVisible();

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Good morning, Madhavi" })).toBeVisible();
    await expect(page.getByText("Offline", { exact: true })).toBeVisible();
    await context.setOffline(false);
  });
});
