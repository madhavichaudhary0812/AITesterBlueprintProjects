import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("first email sign-in sends a one-time link and offers account creation", async ({ page }) => {
  let submittedForm = "";
  await page.route("**/api/config", (route) => route.fulfill({ json: { auth: true, email: true } }));
  await page.route("**/api/account", (route) => route.fulfill({ status: 401, json: { error: "Sign in required" } }));
  await page.route("**/api/auth/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/providers") {
      await route.fulfill({
        json: {
          nodemailer: {
            id: "nodemailer",
            name: "Nodemailer",
            type: "email",
            signinUrl: "/api/auth/signin/nodemailer",
            callbackUrl: "/api/auth/callback/nodemailer",
          },
        },
      });
    } else if (path === "/api/auth/csrf") {
      await route.fulfill({ json: { csrfToken: "test-csrf" } });
    } else if (path === "/api/auth/session") {
      await route.fulfill({ json: null });
    } else if (path === "/api/auth/signin/nodemailer") {
      submittedForm = route.request().postData() ?? "";
      await route.fulfill({
        json: { url: "http://localhost:3100/api/auth/verify-request?provider=nodemailer&type=email" },
      });
    } else {
      await route.continue();
    }
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Sign in or create account" }).click();
  await page.getByLabel("Email address").fill("madhavi@example.com");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();

  await expect.poll(() => submittedForm).not.toBe("");
  expect(new URLSearchParams(submittedForm).get("email")).toBe("madhavi@example.com");
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  expect(new URLSearchParams(submittedForm).get("callbackUrl")).toBe("/profile");
});

test("email sign-in stays disabled when server configuration is incomplete", async ({ page }) => {
  await page.route("**/api/config", (route) => route.fulfill({ json: { auth: false, email: false } }));
  await page.goto("/");

  const signInButton = page.getByRole("button", { name: "Sign in or create account" });
  await expect(signInButton).toBeDisabled();
  await expect(signInButton).toHaveAttribute("title", "Email sign-in isn’t set up on this server yet");
});

test("canceling the sign-in prompt returns to guest mode", async ({ page }) => {
  await page.route("**/api/config", (route) => route.fulfill({ json: { auth: true, email: true } }));
  await page.route("**/api/account", (route) => route.fulfill({ status: 401, json: { error: "Sign in required" } }));
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in or create account" }).click();

  const dialog = page.getByRole("dialog", { name: "Sign in or create an account" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText(/Guest mode/)).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hello Guest" })).toBeVisible();
});

test("signed-in users complete their profile and see their first name on Today", async ({ page }) => {
  let signedIn = false;
  let profile: {
    id: string;
    email: string;
    name: string | null;
    firstName: string | null;
    lastName: string | null;
    currentCompany: string | null;
    pendingEmail: string | null;
    image: string | null;
    emailReminders: boolean;
    emailAvailable: boolean;
    memberSince: string;
  } = {
    id: "user-1",
    email: "person@example.com",
    name: null,
    firstName: null,
    lastName: null,
    currentCompany: null,
    pendingEmail: null,
    image: null,
    emailReminders: true,
    emailAvailable: true,
    memberSince: "2026-12-01T00:00:00.000Z",
  };
  await page.route("**/api/config", (route) => route.fulfill({ json: { auth: true, email: true } }));
  await page.route("**/api/account", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill(signedIn ? { json: profile } : { status: 401, json: { error: "Sign in required" } });
      return;
    }
    const body = route.request().postDataJSON() as { firstName: string; lastName: string; currentCompany: string; email: string };
    profile = { ...profile, firstName: body.firstName, lastName: body.lastName, currentCompany: body.currentCompany, name: `${body.firstName} ${body.lastName}` };
    await route.fulfill({
      json: { firstName: profile.firstName, lastName: profile.lastName, currentCompany: profile.currentCompany, email: profile.email, pendingEmail: null },
    });
  });
  await page.route("**/api/sync", (route) =>
    route.fulfill({ json: { now: new Date().toISOString(), changes: {}, prefs: null } }),
  );

  await page.goto("/settings");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.getByTestId("toast")).toHaveText("Loaded 18 sample applications.");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hello Guest" })).toBeVisible();

  signedIn = true;
  await page.goto("/profile");
  const dialog = page.getByRole("dialog", { name: "Edit your profile" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Later" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("heading", { name: "My profile" })).toBeVisible();
  await dialog.getByLabel("First name").fill("Asha");
  await dialog.getByLabel("Last name").fill("Patel");
  await dialog.getByLabel("Email").fill("person@example.com");
  await dialog.getByLabel("Current organization (optional)").fill("Example Labs");
  await dialog.getByRole("button", { name: "Save profile" }).click();

  await expect(dialog).not.toBeVisible();
  const mergeDialog = page.getByRole("dialog", { name: "Add your data to your account" });
  await expect(mergeDialog).toBeVisible();
  await mergeDialog.getByRole("button", { name: "Add 18 to my account" }).click();
  await expect(page.getByRole("heading", { name: "Good morning, Asha" })).toBeVisible();
  await page.getByRole("link", { name: "Edit profile" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText("Asha", { exact: true })).toBeVisible();
  await expect(page.getByText("Patel", { exact: true })).toBeVisible();
  await expect(page.getByText("person@example.com", { exact: true })).toBeVisible();
  await expect(page.getByText("Example Labs", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Edit profile" }).click();
  await expect(page.getByLabel("Current organization (optional)")).toHaveValue("Example Labs");
  await page.getByLabel("Current organization (optional)").fill("Unsaved Organization");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Example Labs", { exact: true })).toBeVisible();
  await expect(page.getByText("Unsaved Organization", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Edit profile" }).click();
  await page.getByLabel("Current organization (optional)").fill("Updated Organization");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Updated Organization", { exact: true })).toBeVisible();
});
