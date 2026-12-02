import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import type { PrismaClient } from "@/generated/prisma/client";
import { features } from "./config";
import { prisma } from "./db";
import { rateLimit } from "./rate-limit";

export { rateLimit };

export const json = (body: unknown, status = 200, headers?: Record<string, string>) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

/**
 * Wraps an API handler: requires a signed-in session (401 otherwise) and applies the per-user limit
 * of 120 requests a minute (429 with Retry-After, PRD "Rate limits per user").
 */
export async function withUser(
  handler: (db: PrismaClient, userId: string) => Promise<NextResponse>,
  request?: Request,
): Promise<NextResponse> {
  if (request && ["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && !isSameOrigin(request)) {
    return json({ error: "This request is not allowed." }, 403);
  }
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

export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origin).origin === new URL(req.url).origin;
  } catch {
    return false;
  }
}
