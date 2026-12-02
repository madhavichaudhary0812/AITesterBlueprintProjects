import { auth } from "@/auth";
import { adminEmails, features } from "@/server/config";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

function minutesSince(startedAt: Date): number {
  return Math.round((Date.now() - startedAt.getTime()) / 60000);
}

/** Admin status page: last reminder run, failed sends, recent errors; red if no run for 45 minutes (PRD "Monitoring"). */
export default async function AdminStatus() {
  if (!features.auth) return <Msg title="Admin status" text="Sign-in and the database are not set up on this server." />;
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email || !adminEmails().includes(email)) return <Msg title="Not available" text="This page is only for the app’s admins." />;

  const db = prisma();
  const [runs, failed, users] = await Promise.all([
    db.cronRun.findMany({ orderBy: { startedAt: "desc" }, take: 20 }),
    db.reminder.findMany({ where: { emailStatus: "failed" }, orderBy: { dueAt: "desc" }, take: 20, select: { id: true, type: true, dueAt: true, lastError: true, emailAttempts: true } }),
    db.user.count(),
  ]);
  const last = runs[0];
  const minutes = last ? minutesSince(last.startedAt) : null;
  const healthy = minutes !== null && minutes <= 45;

  return (
    <section className="view">
      <div className="head">
        <div>
          <h1>Admin status</h1>
          <p className="sub">{users} users</p>
        </div>
        <span className={`chip ${healthy ? "gr" : "rd"}`} data-testid="heartbeat">
          {healthy ? `Last reminder run ${minutes} min ago` : minutes === null ? "No reminder run yet" : `No run for ${minutes} min`}
        </span>
      </div>
      <div className="stackc">
        <div className="card">
          <h2>Recent runs</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Started (UTC)</th>
                  <th className="num">Sent</th>
                  <th className="num">Errors</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td>{r.job}</td>
                    <td>{r.startedAt.toISOString().replace("T", " ").slice(0, 16)}</td>
                    <td className="num">{r.processed}</td>
                    <td className="num">{r.errors}</td>
                    <td style={{ whiteSpace: "pre-wrap" }}>{r.detail ?? (r.finishedAt ? "" : "Running or stopped early")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <h2>Failed sends</h2>
          {failed.length ? (
            <ul className="chk">
              {failed.map((f) => (
                <li key={f.id}>
                  <span>
                    {f.type} · due {f.dueAt.toISOString().slice(0, 16)} · {f.emailAttempts} attempts · {f.lastError}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">None.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Msg({ title, text }: { title: string; text: string }) {
  return (
    <section className="view">
      <div className="head">
        <div>
          <h1>{title}</h1>
          <p className="sub">{text}</p>
        </div>
      </div>
    </section>
  );
}
