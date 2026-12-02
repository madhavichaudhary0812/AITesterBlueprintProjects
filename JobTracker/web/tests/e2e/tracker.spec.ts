import { expect, test, type Page } from "@playwright/test";

const toast = (page: Page) => page.getByTestId("toast");
const card = (page: Page, company: string) => page.locator('.col [role="button"]').filter({ has: page.locator(".kc .co", { hasText: company }) });
const column = (page: Page, stage: string) => page.locator(`[data-col="${stage}"]`);

async function loadSample(page: Page) {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(toast(page)).toHaveText("Loaded 18 sample applications.");
}

test("L1: pasting a Greenhouse, Naukri or Lever link fills the source with its icon", async ({ page }) => {
  await page.goto("/");
  await page.locator("//button[@id='addBtn']").click();
  for (const [url, name] of [
    ["https://boards.greenhouse.io/northwind/jobs/2231", "Greenhouse"],
    ["https://www.naukri.com/job-listings-qa", "Naukri"],
    ["https://jobs.lever.co/acme/1", "Lever"],
  ]) {
    await page.locator("//input[@id='fUrl']").fill(url);
    await expect(page.locator("//select[@id='fSrc']")).toHaveValue(name);
    await expect(page.locator("//p[@id='fMsg']")).toContainText("Source detected:");
    await expect(page.locator("//p[@id='fMsg']")).toContainText(`${name}.`);
    await expect(page.locator(`//p[@id='fMsg']//span[@data-source='${name}']`)).toBeVisible();
  }
});

test("Add job saves, then the same company + role shows the duplicate warning", async ({ page }) => {
  await page.route("**/api/account", (route) =>
    route.fulfill({ status: 401, json: { error: "Sign in required" } }),
  );
  await page.goto("/");
  await page.locator("//button[@id='addBtn']").click();
  await page.locator("//input[@id='fCo']").fill("Acme");
  await page.locator("//input[@id='fRole']").fill("QA Engineer");
  await page.locator("//form[@id='addF']//button[@type='submit']").click();
  await expect(page.locator("//span[@id='toastT']")).toHaveText("Acme added to Wishlist.");

  await page.keyboard.press("n");
  await page.locator("//input[@id='fCo']").fill("acme");
  await page.locator("//input[@id='fRole']").fill("qa engineer");
  await page.locator("//form[@id='addF']//button[@type='submit']").click();
  await expect(page.locator("//p[@id='fMsg']")).toContainText("You already saved Acme · QA Engineer (Wishlist).");
  await expect(page.locator("//dialog[@id='addDlg']")).toBeVisible();
});

test("C1: card shows resume tag, days since applied, link icon and stage-colour border", async ({ page }) => {
  await loadSample(page);
  await page.goto("/board");
  const c = card(page, "Kestrel Pay");
  await expect(c.locator(".cv")).toHaveText("Design v3");
  await expect(c).toContainText("Applied 7 d ago");
  const link = c.getByRole("link", { name: "Open LinkedIn posting" });
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("href", /linkedin\.com/);
  await expect(c.locator(".kc")).toHaveCSS("border-left-width", "4px");
  await expect(c.locator(".kc")).toHaveCSS("border-left-color", "rgb(37, 99, 201)");
});

test("E1: clearing company in the detail panel blocks Save with 'Company is required'", async ({ page }) => {
  await loadSample(page);
  await page.goto("/board");
  await card(page, "Kestrel Pay").locator(".kc .m").first().click();
  const drawer = page.getByRole("complementary", { name: "Application details" });
  await drawer.getByLabel("Company *").fill("");
  await drawer.getByRole("button", { name: "Save", exact: true }).click();
  await expect(drawer.getByText("Company is required")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card(page, "Kestrel Pay")).toHaveCount(1);
});

test("X1: delete asks for confirmation, then Undo brings the job back unchanged", async ({ page }) => {
  await loadSample(page);
  await page.goto("/board");
  await card(page, "Kestrel Pay").locator(".kc .m").first().click();
  await page.getByRole("complementary", { name: "Application details" }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: "Delete Kestrel Pay?" }).getByRole("button", { name: "Delete" }).click();
  await expect(card(page, "Kestrel Pay")).toHaveCount(0);
  await expect(toast(page)).toContainText("Kestrel Pay deleted.");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card(page, "Kestrel Pay")).toHaveCount(1);
  await expect(card(page, "Kestrel Pay")).toContainText("Applied 7 d ago");
});

test("K1: Space, arrow right, Space moves the card one stage and announces it", async ({ page }) => {
  await loadSample(page);
  await page.goto("/board");
  const c = card(page, "Kestrel Pay");
  const live = page.locator('[id^="DndLiveRegion"]');
  await c.focus();
  await page.keyboard.press("Space");
  await expect(live).toHaveText("Kestrel Pay is over Applied.");
  await expect(c).toHaveClass(/dragging/);
  await page.keyboard.press("ArrowRight");
  await expect(live).toHaveText("Kestrel Pay is over Screening.");
  await page.keyboard.press("Space");
  await expect(live).toHaveText("Kestrel Pay moved to Screening.");
  await expect(column(page, "Screening").locator(".kc .co", { hasText: "Kestrel Pay" })).toBeVisible();
});

test("A1: dragging a Wishlist job to Applied sets the applied date to today", async ({ page }) => {
  await loadSample(page);
  await page.goto("/board");
  const from = card(page, "Bluepeak Analytics");
  const to = column(page, "Applied");
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2, { steps: 5 });
  await page.mouse.move(b.x + b.width / 2, b.y + 60, { steps: 15 });
  await page.mouse.up();
  const moved = to.locator(".kc", { hasText: "Bluepeak Analytics" });
  await expect(moved).toContainText("Applied today");
  await card(page, "Bluepeak Analytics").locator(".kc .m").first().click();
  const applied = page.getByRole("complementary", { name: "Application details" }).getByLabel("Applied", { exact: true });
  const d = new Date();
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  await expect(applied).toHaveValue(key);
  await expect(applied).toBeEditable();
});

test("I1 via the UI: CSV import with preview, mapping and an error report", async ({ page }) => {
  await page.goto("/settings");
  const csv = ["Company,Role,Applied", "Acme,QA,05/03/2026", "Globex,SDET,31/02/2026", "Initech,Tester,"].join("\n");
  await page.getByTestId("import-file").setInputFiles({ name: "jobs.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByTestId("import-summary")).toHaveText("2 ready to import · 0 duplicates · 1 rows with errors");
  await page.getByRole("button", { name: "Import 2 applications" }).click();
  await expect(page.getByText("2 imported · 0 duplicates skipped · 1 rows with errors skipped.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download error report" })).toBeVisible();
});

test("Search in the top bar filters the table", async ({ page }) => {
  await loadSample(page);
  await page.getByRole("searchbox", { name: "Search applications" }).fill("lumen");
  await expect(page).toHaveURL(/\/table$/);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("Lumen Labs");
});

test("Today stage tile opens the table filtered by that stage", async ({ page }) => {
  await loadSample(page);
  await page.goto("/");
  await page.getByTestId("tile-Offer").click();
  await expect(page).toHaveURL(/\/table$/);
  await expect(page.locator("tbody tr")).toHaveCount(2);
});
