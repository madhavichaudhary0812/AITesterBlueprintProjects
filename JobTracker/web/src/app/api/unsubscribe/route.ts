import { features } from "@/server/config";
import { prisma } from "@/server/db";
import { verifyUnsubscribeToken } from "@/server/mail";

const page = (title: string, text: string, status = 200) =>
  new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font:16px system-ui;max-width:520px;margin:15vh auto;padding:0 16px;color:#3b2219"><h1 style="font-family:Georgia,serif">${title}</h1><p>${text}</p><p><a href="/">Open Job Tracker</a></p></body>`, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });

/** One-click unsubscribe from every reminder email (R8). Bell and pop-ups are unchanged. */
async function handle(req: Request) {
  const url = new URL(req.url);
  const u = url.searchParams.get("u") ?? "";
  const t = url.searchParams.get("t") ?? "";
  if (!features.database || !u || !t || !verifyUnsubscribeToken(u, t)) return page("Link not valid", "This unsubscribe link is not valid.", 400);
  await prisma().user.updateMany({ where: { id: u }, data: { emailReminders: false } });
  return page("Email reminders are off", "You won’t get reminder emails any more. The in-app bell and pop-ups still work. You can turn emails back on in Settings.");
}

export const GET = handle;
export const POST = handle;
