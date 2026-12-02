import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const userFindUnique = vi.fn();
  const userUpdate = vi.fn();
  const emailChangeCreate = vi.fn();
  const emailChangeDeleteMany = vi.fn();
  const emailChangeFindUnique = vi.fn();
  const verificationTokenDeleteMany = vi.fn();
  const sendEmailChangeVerification = vi.fn();
  const transaction = vi.fn();
  const db = {
    user: { findUnique: userFindUnique, update: userUpdate },
    emailChangeToken: { create: emailChangeCreate, deleteMany: emailChangeDeleteMany, findUnique: emailChangeFindUnique },
    verificationToken: { deleteMany: verificationTokenDeleteMany },
    $transaction: transaction,
  };
  return {
    db,
    withUser: vi.fn(),
    sendEmailChangeVerification,
    userFindUnique,
    userUpdate,
    emailChangeCreate,
    emailChangeDeleteMany,
    emailChangeFindUnique,
    verificationTokenDeleteMany,
    transaction,
  };
});

vi.mock("@/server/http", () => ({
  json: (body: unknown, status = 200, headers?: Record<string, string>) =>
    new Response(JSON.stringify(body), { status, headers }),
  readJson: async (request: Request) => request.json(),
  withUser: mocks.withUser,
}));

vi.mock("@/server/config", () => ({
  features: { auth: true, email: true },
}));

vi.mock("@/server/db", () => ({ prisma: () => mocks.db }));
vi.mock("@/server/mail", () => ({ sendEmailChangeVerification: mocks.sendEmailChangeVerification }));
vi.mock("@/server/services", () => ({ deleteAccount: vi.fn(), revokeGoogleToken: vi.fn() }));
vi.mock("@/auth", () => ({ signOut: vi.fn() }));

import { PATCH } from "@/app/api/account/route";
import { GET as showEmailConfirmation, POST as verifyEmail } from "@/app/api/account/verify-email/route";

const request = (body: unknown) =>
  new Request("https://app.example/api/account", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

describe("account profile API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.withUser.mockImplementation(
      async (handler: (db: never, userId: string) => Promise<Response>) => handler(mocks.db as never, "user-1"),
    );
    mocks.userFindUnique.mockImplementation(async ({ where }: { where: { id?: string; email?: string } }) =>
      where.id ? { email: "old@example.com" } : null,
    );
    mocks.userUpdate.mockResolvedValue({ email: "old@example.com" });
    mocks.emailChangeDeleteMany.mockResolvedValue({ count: 1 });
    mocks.emailChangeCreate.mockResolvedValue({});
    mocks.emailChangeFindUnique.mockResolvedValue(null);
    mocks.verificationTokenDeleteMany.mockResolvedValue({ count: 0 });
    mocks.sendEmailChangeVerification.mockResolvedValue(undefined);
    mocks.transaction.mockImplementation(async (callback: (tx: never) => Promise<unknown>) => callback(mocks.db as never));
  });

  it("saves first and last names while retaining the verified sign-in email", async () => {
    const response = await PATCH(request({
      firstName: "  Asha ",
      lastName: "Patel ",
      currentCompany: "Example Labs",
      email: "old@example.com",
    }));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      firstName: "Asha",
      lastName: "Patel",
      currentCompany: "Example Labs",
      email: "old@example.com",
      pendingEmail: null,
    });
    expect(mocks.userUpdate).toHaveBeenCalledWith(expect.objectContaining({
      data: { firstName: "Asha", lastName: "Patel", currentCompany: "Example Labs", name: "Asha Patel" },
    }));
    expect(mocks.sendEmailChangeVerification).not.toHaveBeenCalled();
  });

  it("sends a confirmation link without replacing the verified email immediately", async () => {
    const response = await PATCH(request({
      firstName: "Asha",
      lastName: "Patel",
      email: "new@example.com",
    }));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ email: "old@example.com", pendingEmail: "new@example.com" });
    expect(mocks.emailChangeCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ email: "new@example.com", userId: "user-1" }),
    }));
    expect(mocks.sendEmailChangeVerification).toHaveBeenCalledWith(
      "new@example.com",
      expect.stringMatching(/^https:\/\/app\.example\/api\/account\/verify-email\?token=/),
    );
    expect(mocks.userUpdate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.not.objectContaining({ email: "new@example.com" }),
    }));
  });

  it("applies the new email only after its token is confirmed", async () => {
    const token = "one-time-token-that-is-long-enough";
    const tokenHash = createHash("sha256").update(token).digest("hex");
    mocks.emailChangeFindUnique.mockResolvedValue({
      tokenHash,
      userId: "user-1",
      email: "new@example.com",
      expiresAt: new Date(Date.now() + 60_000),
    });

    const confirmation = await showEmailConfirmation(new Request(`https://app.example/api/account/verify-email?token=${token}`));
    expect(confirmation.status).toBe(200);
    expect(await confirmation.text()).toContain("Confirm email change");
    expect(mocks.userUpdate).not.toHaveBeenCalled();

    const response = await verifyEmail(new Request("https://app.example/api/account/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
    }));

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://app.example/settings");
    expect(mocks.userUpdate).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "user-1" },
      data: expect.objectContaining({ email: "new@example.com", emailVerified: expect.any(Date) }),
    }));
    expect(mocks.emailChangeDeleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
  });
});
