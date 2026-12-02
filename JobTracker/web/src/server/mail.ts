import { createHmac, timingSafeEqual } from "node:crypto";
import nodemailer from "nodemailer";
import { appUrl } from "./config";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  /** Stable ID so a retried send is recognisable (reminder ID or digest key). */
  messageKey: string;
  unsubscribeUrl: string;
}

export type Sender = (m: Mail) => Promise<void>;

/** Sends from the owner's Gmail with an app password (PRD decision: no domain yet). */
export function gmailSender(): Sender {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD are not set");
  const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  return async (m) => {
    await transport.sendMail({
      from: process.env.EMAIL_FROM ?? `Job Tracker By Madhavi <${user}>`,
      to: m.to,
      subject: m.subject,
      text: `${m.text}\n\nOpen Job Tracker: ${appUrl()}\n\nTurn off reminder emails: ${m.unsubscribeUrl}`,
      messageId: `<${m.messageKey}@job-tracker-by-madhavi>`,
      headers: { "List-Unsubscribe": `<${m.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
  };
}

/** Sends a verification link before changing the user's passwordless sign-in email. */
export async function sendEmailChangeVerification(to: string, verificationUrl: string): Promise<void> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD are not set");
  const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  await transport.sendMail({
    from: process.env.EMAIL_FROM ?? `Job Tracker By Madhavi <${user}>`,
    to,
    subject: "Confirm your Job Tracker email address",
    text: `Use this link to change the email address on your Job Tracker account:\n\n${verificationUrl}\n\nThis link expires in one hour. If you did not request this change, you can ignore this email.`,
  });
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD are not set");
  const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  await transport.sendMail({
    from: process.env.EMAIL_FROM ?? `Job Tracker By Madhavi <${user}>`,
    to,
    subject: "Reset your Job Tracker password",
    text: `Use this link to reset your Job Tracker password:\n\n${resetUrl}\n\nThis link expires in one hour and can only be used once. If you did not request a reset, you can ignore this email.`,
  });
}

const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
};

/** Signed, user-specific token for the one-click unsubscribe link (R8). */
export function unsubscribeToken(userId: string): string {
  return createHmac("sha256", secret()).update(`unsubscribe:${userId}`).digest("base64url");
}

export function verifyUnsubscribeToken(userId: string, token: string): boolean {
  const a = Buffer.from(unsubscribeToken(userId));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const unsubscribeUrl = (userId: string) => `${appUrl()}/api/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId)}`;
