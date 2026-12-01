import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const g = globalThis as unknown as { __prisma?: PrismaClient };

/** One Prisma client per server process (reused across hot reloads in development). */
export function prisma(): PrismaClient {
  if (!g.__prisma) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    g.__prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  }
  return g.__prisma;
}
