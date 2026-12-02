import type { PrismaClient } from "@/generated/prisma/client";

/** Fixed-window counter in Postgres, shared by every server instance. Returns seconds to wait, or 0 if allowed. */
export async function rateLimit(db: PrismaClient, key: string, limit: number, windowMs: number, now = Date.now()): Promise<number> {
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "windowStart", "count") VALUES (${key}, ${windowStart}, 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" = EXCLUDED."windowStart" THEN "RateLimit"."count" + 1 ELSE 1 END,
      "windowStart" = EXCLUDED."windowStart"
    RETURNING "count"`;
  const count = Number(rows[0]?.count ?? 0);
  return count > limit ? Math.ceil((windowStart.getTime() + windowMs - now) / 1000) : 0;
}
