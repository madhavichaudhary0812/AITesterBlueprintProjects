import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

/** Noon today in Asia/Kolkata, so 09:00 reminders for today are due. */
function noonToday(): Date {
  const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return new Date(`${key}T12:00:00+05:30`);
}

async function setPermission(page: Page, perm: NotificationPermission) {
  await page.addInitScript((p) => {
    Object.defineProperty(Notification, "permission", { get: () => p, configurable: true });
    Notification.requestPermission = async () => p;
  }, perm);
}

async function loadSample(page: Page) {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.getByTestId("toast")).toHaveText("Loaded 18 sample applications.");
}

const dueList = (page: Page) => page.getByRole("list", { name: "Due today and overdue" });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(noonToday());
});

test("Today lists due reminders; Done removes one and Undo brings it back", async ({ page }) => {
  await setPermission(page, "denied");
  await loadSample(page);
  await page.getByRole("link", { name: "Today" }).click();
  const item = dueList(page).getByTestId("due-item").filter({ hasText: "Kestrel Pay" });
  await expect(item).toContainText("Follow up today");
  await item.getByRole("button", { name: "Done" }).click();
  await expect(item).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(dueList(page).getByTestId("due-item").filter({ hasText: "Kestrel Pay" })).toHaveCount(1);
});

test("Suggest Ghosted at 21 days offers Mark Ghosted", async ({ page }) => {
  await setPermission(page, "denied");
  await loadSample(page);
  await page.getByRole("link", { name: "Today" }).click();
  const item = dueList(page).getByTestId("due-item").filter({ hasText: "Verdant Energy" }).filter({ hasText: "mark as Ghosted?" });
  await item.getByRole("button", { name: "Mark Ghosted" }).click();
  await expect(page.locator("#toastT")).toHaveText("Verdant Energy moved to Ghosted.");
});

test("Snooze for 1 week shows when it comes back", async ({ page }) => {
  await setPermission(page, "denied");
  await loadSample(page);
  await page.getByRole("link", { name: "Today" }).click();
  const item = dueList(page).getByTestId("due-item").filter({ hasText: "Kestrel Pay" });
  await item.getByRole("combobox").selectOption("7");
  await expect(page.getByTestId("toast")).toContainText("Snoozed until");
  await expect(item).toHaveCount(0);
});

test("Bell shows the unread count; opening reads them and Dismiss hides one", async ({ page }) => {
  await setPermission(page, "denied");
  await loadSample(page);
  const count = page.getByTestId("bell-count");
  await expect(count).toBeVisible();
  await page.getByRole("button", { name: /^Notifications,/ }).click();
  await expect(count).toHaveCount(0);
  const panel = page.getByRole("region", { name: "Notifications" });
  const before = await panel.getByRole("button", { name: "Dismiss" }).count();
  await panel.getByRole("button", { name: "Dismiss" }).first().click();
  await expect(panel.getByRole("button", { name: "Dismiss" })).toHaveCount(Math.min(5, before));
});

test("P2: Not now hides the alerts card for 7 days", async ({ page }) => {
  await setPermission(page, "default");
  await loadSample(page);
  await page.getByRole("link", { name: "Today" }).click();
  const card = page.getByTestId("alerts-card");
  await expect(card).toContainText("Get a pop-up when a follow-up or interview is due");
  await card.getByRole("button", { name: "Not now" }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Due today and overdue" })).toBeVisible();
  await expect(page.getByTestId("alerts-card")).toHaveCount(0);
  await page.clock.setFixedTime(new Date(noonToday().getTime() + 8 * 864e5));
  await page.reload();
  await expect(page.getByTestId("alerts-card")).toBeVisible();
});

test("P1: with pop-ups blocked, the bell still works and Settings shows Blocked with unblock steps", async ({ page }) => {
  await setPermission(page, "denied");
  await loadSample(page);
  await expect(page.getByTestId("bell-count")).toBeVisible();
  await expect(page.getByTestId("popup-status")).toHaveText("Blocked: click the lock icon in the address bar → Notifications → Allow");
  await expect(page.getByTestId("notification-settings").getByText("Blocked", { exact: true })).toBeVisible();
});

test("R5 in the browser: a due reminder pops up once, not again after reload", async ({ page }) => {
  await page.addInitScript(() => {
    const shown: string[] = JSON.parse(sessionStorage.getItem("shown") ?? "[]");
    class FakeNotification {
      static permission: NotificationPermission = "granted";
      static requestPermission = async () => "granted" as NotificationPermission;
      constructor(title: string) {
        shown.push(title);
        sessionStorage.setItem("shown", JSON.stringify(shown));
      }
    }
    Object.defineProperty(window, "Notification", { value: FakeNotification, configurable: true });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect.poll(async () => JSON.parse((await page.evaluate(() => sessionStorage.getItem("shown"))) ?? "[]").length).toBeGreaterThan(0);
  const first: string[] = JSON.parse((await page.evaluate(() => sessionStorage.getItem("shown"))) ?? "[]");
  expect(new Set(first).size).toBe(first.length);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Due today and overdue" })).toBeVisible();
  await expect.poll(async () => JSON.parse((await page.evaluate(() => sessionStorage.getItem("shown"))) ?? "[]").length).toBe(first.length);
});

test("Follow-ups page groups by due date; Complete moves one to Completed", async ({ page }) => {
  await setPermission(page, "denied");
  await loadSample(page);
  await page.getByRole("link", { name: "Follow-ups" }).click();
  const today = page.locator('[data-group="Due today"]');
  const row = today.locator("li", { hasText: "Kestrel Pay" });
  await expect(row).toContainText("First follow-up");
  await row.getByRole("button", { name: "Complete" }).click();
  await expect(page.locator('[data-group="Completed"]').locator("li", { hasText: "Kestrel Pay" })).toHaveCount(1);
});

test("Tasks and a custom reminder can be added from the job panel", async ({ page }) => {
  await setPermission(page, "denied");
  await loadSample(page);
  await page.goto("/table");
  await page.locator("tbody tr", { hasText: "Lumen Labs" }).click();
  const drawer = page.getByRole("complementary", { name: "Application details" });
  await drawer.getByLabel("Task", { exact: true }).fill("Send portfolio");
  await drawer.getByRole("button", { name: "Add" }).click();
  await expect(drawer.getByRole("checkbox", { name: "Send portfolio" })).toBeVisible();
  await drawer.getByLabel("Reminder", { exact: true }).fill("Ask about salary band");
  const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(noonToday().getTime() + 2 * 864e5));
  await drawer.getByLabel("Reminder date").fill(key);
  await drawer.getByRole("button", { name: "Set" }).click();
  await expect(drawer.getByText("Reminder · Ask about salary band")).toBeVisible();
});
