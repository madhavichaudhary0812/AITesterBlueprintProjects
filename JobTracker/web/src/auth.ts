import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Nodemailer from "next-auth/providers/nodemailer";
import { prisma } from "@/server/db";
import { features } from "@/server/config";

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

export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: features.auth ? PrismaAdapter(prisma()) : undefined,
  session: { strategy: "database" },
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  providers: emailProvider(),
  callbacks: {
    session({ session, user }) {
      if (session.user && user) session.user.id = user.id;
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
