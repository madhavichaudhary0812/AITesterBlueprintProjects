import { defineConfig } from "prisma/config";

// Load .env for the Prisma CLI (Next.js loads it for the app itself).
try {
  process.loadEnvFile(".env");
} catch {
  /* no .env file: rely on the environment (e.g. Vercel) */
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: process.env.DATABASE_URL ?? "",
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
