import { NextResponse } from "next/server";
import { features } from "@/server/config";

/** Tells the browser which cloud features this deployment has, so the UI can offer or hide them. */
export function GET() {
  return NextResponse.json({ auth: features.auth, email: features.email, ai: features.ai }, { headers: { "Cache-Control": "no-store" } });
}
