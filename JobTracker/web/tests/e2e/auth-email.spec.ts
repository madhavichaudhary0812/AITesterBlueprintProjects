import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";
import { encode } from "next-auth/jwt";
import { E2E_AUTH_SECRET } from "./fixtures";

test.use({ authenticated: false, serviceWorkers: "block" });

async function mockEmailSignIn(page: Page) {
  let submittedForm = "";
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
  return () => submittedForm;
}

async function mockCredentialsLogin(page: Page, valid: boolean) {
  let submittedEmail = "";
  const account = {
    id: "test-user",
    email: "person@example.com",
    name: "Test User",
    firstName: "Test",
    lastName: "User",
    currentCompany: null,
    pendingEmail: null,
    image: null,
    emailReminders: true,
    emailAvailable: true,
    memberSince: "2026-12-01T00:00:00.000Z",
  };
  await page.route("**/api/auth/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/providers") {
      await route.fulfill({ json: { credentials: { id: "credentials", name: "Credentials", type: "credentials" } } });
    } else if (path === "/api/auth/csrf") {
      await route.fulfill({ json: { csrfToken: "test-csrf" } });
    } else if (path === "/api/auth/session") {
      await route.fulfill({ json: null });
    } else if (path === "/api/auth/callback/credentials") {
      submittedEmail = new URLSearchParams(route.request().postData() ?? "").get("email") ?? "";
      if (!valid) {
        await route.fulfill({ json: { url: "http://localhost:3100/login?error=CredentialsSignin&code=credentials" } });
        return;
      }
      const sessionToken = await encode({
        token: { sub: account.id, email: account.email, name: account.name },
        secret: E2E_AUTH_SECRET,
        salt: "authjs.session-token",
      });
      await route.fulfill({
        json: { url: "http://localhost:3100/" },
        headers: { "Set-Cookie": `authjs.session-token=${sessionToken}; Path=/; HttpOnly; SameSite=Lax` },
      });
    } else {
      await route.continue();
    }
  });
  if (valid) {
    await page.route("**/api/account", (route) =>
      route.fulfill({ json: account }),
    );
  }
  return () => submittedEmail;
}

test("unauthenticated visitors see login only and protected URLs redirect", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await expect(page.getByText("YOUR CAREER, ORGANIZED")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Create account", exact: true })).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.locator('input[autocomplete="current-password"]')).toBeVisible();
  await expect(page.locator(".side")).toHaveCount(0);

  await page.goto("/interviews");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
});

test("login rejects invalid credentials with a generic error", async ({ page }) => {
  const submittedEmail = await mockCredentialsLogin(page, false);
  await page.goto("/login");
  await page.getByLabel("Email address").fill("person@example.com");
  await page.locator('input[autocomplete="current-password"]').fill("WrongPassword1!");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator(".auth-error[role='alert']")).toContainText("Email or password is incorrect.");
  expect(submittedEmail()).toBe("person@example.com");
});

test("valid credentials redirect to the protected Today page", async ({ page }) => {
  const submittedEmail = await mockCredentialsLogin(page, true);
  await page.goto("/login");
  await page.getByLabel("Email address").fill("person@example.com");
  await page.locator('input[autocomplete="current-password"]').fill("StrongPassword1!");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await expect(page).toHaveURL("http://localhost:3100/");
  expect(submittedEmail()).toBe("person@example.com");
});

test("signup validates and sends a verification link without exposing duplicate-account status", async ({ page }) => {
  const submittedForm = await mockEmailSignIn(page);
  let registration: Record<string, unknown> | undefined;
  await page.route("**/api/auth/register", async (route) => {
    registration = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 202, json: { accepted: true } });
  });

  await page.goto("/signup");
  await page.getByLabel("First name").fill("Asha");
  await page.getByLabel("Last name").fill("Patel");
  await page.getByLabel("Email address").fill("asha@example.com");
  await page.getByLabel("Create password").fill("StrongPassword1!");
  await page.getByLabel("Confirm password").fill("StrongPassword1!");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect.poll(() => registration).toMatchObject({
    firstName: "Asha",
    lastName: "Patel",
    email: "asha@example.com",
    password: "StrongPassword1!",
  });
  await expect.poll(() => submittedForm()).not.toBe("");
  expect(new URLSearchParams(submittedForm()).get("email")).toBe("asha@example.com");
  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
});

test("forgot password gives a non-enumerating confirmation", async ({ page }) => {
  await page.route("**/api/auth/forgot-password", (route) =>
    route.fulfill({ json: { message: "If a verified account matches that email, password reset instructions are on the way." } }),
  );
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill("nobody@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(/If a verified account matches that email/)).toBeVisible();
});

test("a valid reset link updates the password and returns to login", async ({ page }) => {
  let resetRequest: Record<string, unknown> | undefined;
  await page.route("**/api/auth/reset-password", async (route) => {
    resetRequest = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ json: { reset: true } });
  });
  await page.goto("/reset-password?token=reset-token-abcdefghijklmnopqrstuvwxyz");
  const passwordFields = page.locator('input[autocomplete="new-password"]');
  await passwordFields.nth(0).fill("UpdatedPassword2!");
  await passwordFields.nth(1).fill("UpdatedPassword2!");
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page).toHaveURL(/\/login\?passwordReset=1$/);
  expect(resetRequest).toEqual({ token: "reset-token-abcdefghijklmnopqrstuvwxyz", password: "UpdatedPassword2!" });
});
