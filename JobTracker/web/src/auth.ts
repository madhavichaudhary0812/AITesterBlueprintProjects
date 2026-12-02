import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Nodemailer from "next-auth/providers/nodemailer";
import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { features } from "@/server/config";
import { rateLimit } from "@/server/rate-limit";
import { verifyPassword } from "@/server/password";
import { createHash } from "node:crypto";

const emailProvider = () => {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!features.auth || !user || !pass) return [];
  return [
    Nodemailer({
      server: { host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } },
      from: process.env.EMAIL_FROM ?? `Job Tracker By Madhavi <${user}>`,
      maxAge: 15 * 60,
    }),
  ];
};

const passwordProvider = () => {
  if (!features.auth) return [];
  return [
    Credentials({
      credentials: {
        email: { label: "Email address", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
        const password = typeof credentials?.password === "string" ? credentials.password : "";
        if (!email || !password || email.length > 254 || password.length > 128) return null;

        const db = prisma();
        const hash = (value: string) => createHash("sha256").update(value).digest("hex");
        const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
        const [emailWait, ipWait] = await Promise.all([
          rateLimit(db, `login-email:${hash(email)}`, 10, 15 * 60_000),
          rateLimit(db, `login-ip:${hash(ip)}`, 30, 15 * 60_000),
        ]);
        if (emailWait || ipWait) return null;

        const user = await db.user.findUnique({
          where: { email },
          select: { id: true, email: true, name: true, emailVerified: true, passwordHash: true },
        });
        const valid = await verifyPassword(password, user?.passwordHash ?? null);
        if (!user?.emailVerified || !user.passwordHash || !valid) return null;
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ];
};

export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: features.auth ? PrismaAdapter(prisma()) : undefined,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  providers: [...emailProvider(), ...passwordProvider()],
  callbacks: {
    authorized({ auth, request }) {
      const path = request.nextUrl.pathname;
      const publicPaths = ["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"];
      if (publicPaths.includes(path)) {
        if (auth && (path === "/login" || path === "/signup")) {
          return NextResponse.redirect(new URL("/", request.url));
        }
        return true;
      }
      if (!auth) {
        const login = new URL("/login", request.url);
        const returnTo = `${request.nextUrl.pathname}${request.nextUrl.search}`;
        if (returnTo !== "/") login.searchParams.set("callbackUrl", returnTo);
        return NextResponse.redirect(login);
      }
      return true;
    },
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
}));

/** The signed-in user's ID, or null. Every API route scopes its queries to this ID (S1). */
export async function currentUserId(): Promise<string | null> {
  if (!features.auth) return null;
  const s = await auth();
  return s?.user?.id ?? null;
}
