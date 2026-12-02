import { encode } from "next-auth/jwt";
import { test as base, expect } from "@playwright/test";

export const E2E_AUTH_SECRET = "playwright-only-session-secret";

const initialProfile = {
  id: "test-user",
  email: "person@example.com",
  name: "Test User",
  firstName: "Test",
  lastName: "User",
  currentCompany: null as string | null,
  pendingEmail: null as string | null,
  image: null as string | null,
  emailReminders: true,
  emailAvailable: true,
  memberSince: "2026-12-01T00:00:00.000Z",
};

export const test = base.extend<{ authenticated: boolean }>({
  authenticated: [true, { option: true }],
  page: async ({ page, authenticated }, runTest) => {
    const profile = { ...initialProfile };
    if (authenticated) {
      const sessionToken = await encode({
        token: { sub: profile.id, email: profile.email, name: profile.name },
        secret: E2E_AUTH_SECRET,
        salt: "authjs.session-token",
      });
      await page.context().addCookies([{
        name: "authjs.session-token",
        value: sessionToken,
        url: "http://localhost:3100",
        httpOnly: true,
        sameSite: "Lax",
      }]);
    }

    await page.route("**/api/config", (route) => route.fulfill({ json: { auth: true, email: true, ai: true } }));
    await page.route("**/api/account", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill(authenticated ? { json: profile } : { status: 401, json: { error: "Sign in required" } });
        return;
      }
      if (route.request().method() === "PATCH") {
        const body = route.request().postDataJSON() as Partial<typeof profile>;
        Object.assign(profile, body, { name: `${body.firstName ?? profile.firstName} ${body.lastName ?? profile.lastName}` });
        await route.fulfill({
          json: {
            firstName: profile.firstName,
            lastName: profile.lastName,
            currentCompany: profile.currentCompany,
            email: profile.email,
            pendingEmail: profile.pendingEmail,
          },
        });
        return;
      }
      await route.fulfill({ status: 204 });
    });
    await page.route("**/api/sync", (route) =>
      route.fulfill({ json: { now: new Date().toISOString(), changes: {}, prefs: null } }),
    );
    await page.route("**/api/account/password", (route) => route.fulfill({ json: { updated: true } }));

    await runTest(page);
  },
});

export { expect };
