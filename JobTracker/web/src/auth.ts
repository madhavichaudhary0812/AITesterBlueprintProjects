import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { prisma } from "@/server/db";
import { features } from "@/server/config";

/**
 * Optional Google sign-in (PRD module 1). Scopes: openid email profile only — never inbox access.
 * access_type=offline returns a refresh token so account deletion can revoke Google access (D1).
 */
export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: features.auth ? PrismaAdapter(prisma()) : undefined,
  session: { strategy: "database" },
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: { params: { scope: "openid email profile", access_type: "offline" } },
    }),
  ],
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
