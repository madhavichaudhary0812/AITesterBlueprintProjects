import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import type { PrismaClient } from "@/generated/prisma/client";
import { features } from "./config";
import { prisma } from "./db";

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

export const json = (body: unknown, status = 200, headers?: Record<string, string>) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

/**
 * Wraps an API handler: requires a signed-in session (401 otherwise) and applies the per-user limit
 * of 120 requests a minute (429 with Retry-After, PRD "Rate limits per user").
 */
export async function withUser(handler: (db: PrismaClient, userId: string) => Promise<NextResponse>): Promise<NextResponse> {
  if (!features.auth) return json({ error: "Sign-in is not set up on this server." }, 503);
  const userId = await currentUserId();
  if (!userId) return json({ error: "Sign in required" }, 401);
  const db = prisma();
  const wait = await rateLimit(db, `user:${userId}`, 120, 60_000);
  if (wait) return json({ error: "Too many requests", retryAfter: wait }, 429, { "Retry-After": String(wait) });
  return handler(db, userId);
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b = await req.json();
    return typeof b === "object" && b !== null && !Array.isArray(b) ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
