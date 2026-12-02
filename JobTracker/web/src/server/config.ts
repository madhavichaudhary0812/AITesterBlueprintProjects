/** Which cloud features are configured. Without them the app stays guest-only (data in the browser). */
export const features = {
  get database() {
    return Boolean(process.env.DATABASE_URL);
  },
  get auth() {
    return Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET && process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
  },
  get email() {
    return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
  },
  get ai() {
    return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
  },
};

export const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Admins who may open /admin/status (comma separated emails). */
export const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

/** Anonymous question-bank submissions are moderated by this explicit, separate allowlist. */
export const questionBankModeratorEmails = () =>
  (process.env.QUESTION_BANK_MODERATOR_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
