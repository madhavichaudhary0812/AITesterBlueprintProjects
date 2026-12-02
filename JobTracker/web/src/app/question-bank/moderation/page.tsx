"use client";

import { useEffect, useState } from "react";

type PendingQuestion = {
  id: string;
  question: string;
  category: string;
  difficulty: string | null;
  flaggedForReview: boolean;
  submittedAt: string;
};

export default function QuestionBankModerationPage() {
  const [questions, setQuestions] = useState<PendingQuestion[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "forbidden" | "unavailable">("loading");
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const response = await fetch("/api/question-bank/moderation", { cache: "no-store" });
      if (response.status === 401 || response.status === 403) {
        setStatus("forbidden");
        return;
      }
      if (!response.ok) {
        setStatus("unavailable");
        return;
      }
      const data = (await response.json()) as { questions?: PendingQuestion[] };
      setQuestions(data.questions ?? []);
      setStatus("ready");
    } catch {
      setStatus("unavailable");
    }
  }

  useEffect(() => { void Promise.resolve().then(load); }, []);

  async function moderate(id: string, action: "approve" | "reject") {
    setMessage("");
    try {
      const response = await fetch("/api/question-bank/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Moderation action failed.");
      setQuestions((items) => items.filter((item) => item.id !== id));
      setMessage(action === "approve" ? "Question approved and published anonymously." : "Question rejected and kept out of the public bank.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Moderation action failed.");
    }
  }

  return (
    <section className="view question-bank">
      <header className="head">
        <div><h1>Question Bank Moderation</h1><p className="sub">Review voluntary contributions before they can appear in the shared bank.</p></div>
      </header>
      <div className="resume-privacy" role="note">
        Potential personal information checks are only heuristics. Review every question for names, employer-specific content, and confidential material before approval.
      </div>
      {status === "loading" && <p role="status">Loading moderation queue…</p>}
      {status === "forbidden" && <div className="card"><h2>Moderator access required</h2><p className="sub">Sign in with an account on the configured question-bank moderator allowlist.</p></div>}
      {status === "unavailable" && <div className="card"><h2>Moderation is unavailable</h2><p className="sub">Check database, sign-in, and moderator configuration.</p></div>}
      {status === "ready" && (
        <section className="card question-bank-section">
          <h2>Pending contributions · {questions.length}</h2>
          {questions.length === 0 ? <p className="empty">The moderation queue is clear.</p> : (
            <ul className="question-list">
              {questions.map((item) => (
                <li className="question-item" key={item.id}>
                  <div className="question-title"><span className="chip bl">{item.category}</span>{item.difficulty && <span className="chip">{item.difficulty}</span>}</div>
                  <strong>{item.question}</strong>
                  {item.flaggedForReview && <p className="err">Potential identifying content detected. Verify manually before approval.</p>}
                  <p className="hint">Submitted {new Date(item.submittedAt).toLocaleString()}. Contributor identity is not displayed.</p>
                  <div className="inlineform">
                    <button className="btn pri sm" type="button" onClick={() => moderate(item.id, "approve")}>Approve</button>
                    <button className="btn sm danger" type="button" onClick={() => moderate(item.id, "reject")}>Reject</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {message && <p role="status" className="resume-message">{message}</p>}
    </section>
  );
}
