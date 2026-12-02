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
  expect(new URLSearchParams(submittedForm).get("callbackUrl")).toBe("/");
});

test("email sign-in stays disabled when server configuration is incomplete", async ({ page }) => {
  await page.route("**/api/config", (route) => route.fulfill({ json: { auth: false, email: false } }));
  await page.goto("/");

  const signInButton = page.getByRole("button", { name: "Sign in or create account" });
  await expect(signInButton).toBeDisabled();
  await expect(signInButton).toHaveAttribute("title", "Email sign-in isn’t set up on this server yet");
});
