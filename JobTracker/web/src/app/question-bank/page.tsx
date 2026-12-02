"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useApplications, useInterviews } from "@/lib/hooks";
import { INTERVIEW_QUESTION_CATEGORIES, type Application, type InterviewQuestionCategory, type SharedInterviewQuestion } from "@/lib/types";
import { LoadSampleWorkspaceButton } from "@/components/LoadSampleWorkspaceButton";

type SharedResponse = { available?: boolean; questions?: SharedInterviewQuestion[]; error?: string };
const EMPTY_APPLICATIONS: Application[] = [];

export default function QuestionBankPage() {
  const interviews = useInterviews();
  const applications = useApplications() ?? EMPTY_APPLICATIONS;
  const appById = useMemo(() => new Map(applications.map((app) => [app.id, app])), [applications]);
  const personalQuestions = useMemo(
    () => interviews.flatMap((interview) => (interview.questions ?? []).map((question) => ({
      ...question,
      interview,
      application: appById.get(interview.applicationId),
    }))),
    [interviews, appById],
  );
  const [shared, setShared] = useState<SharedInterviewQuestion[]>([]);
  const [sharedAvailable, setSharedAvailable] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [question, setQuestion] = useState("");
  const [shareCategory, setShareCategory] = useState<InterviewQuestionCategory>("Technical");
  const [shareDifficulty, setShareDifficulty] = useState("");
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/question-bank", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Shared bank is temporarily unavailable.");
        return (await response.json()) as SharedResponse;
      })
      .then((data) => {
        if (!active) return;
        setSharedAvailable(Boolean(data.available));
        setShared(data.questions ?? []);
      })
      .catch(() => {
        if (active) {
          setSharedAvailable(false);
          setShared([]);
        }
      });
    return () => { active = false; };
  }, []);

  const matches = (item: { category: string; question: string }) =>
    (!category || item.category === category)
    && (!search.trim() || `${item.category} ${item.question}`.toLowerCase().includes(search.trim().toLowerCase()));
  const visiblePersonal = personalQuestions.filter(matches);
  const visibleShared = shared.filter(matches);

  function prepareShare(item: { question: string; category: InterviewQuestionCategory; difficulty?: string }) {
    setQuestion(item.question);
    setShareCategory(item.category);
    setShareDifficulty(item.difficulty ?? "");
    setConsent(false);
    setMessage("Review this question and remove any employer-specific or confidential details before sharing.");
    document.getElementById("share-question")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function submitContribution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/question-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, category: shareCategory, difficulty: shareDifficulty, consent }),
      });
      const result = (await response.json()) as { status?: string; error?: string; flaggedForReview?: boolean };
      if (!response.ok) throw new Error(result.error || (response.status === 401 ? "Sign in to submit an anonymous contribution." : "Could not submit this question."));
      setMessage(result.flaggedForReview
        ? "Submitted for moderation. Potential identifying content was flagged; it will not be public until approved."
        : "Submitted anonymously for moderation. It will not be public until approved.");
      setQuestion("");
      setShareDifficulty("");
      setConsent(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not submit this question.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="view question-bank">
      <header className="head">
        <div>
          <h1>Interview Question Bank</h1>
          <p className="sub">Your interview questions stay private unless you choose to share one anonymously.</p>
        </div>
        <div className="resume-actions">
          {personalQuestions.length === 0 && <LoadSampleWorkspaceButton />}
          <Link className="btn sm" href="/interviews">Interview tracker</Link>
          <Link className="btn sm" href="/question-bank/moderation">Moderator inbox</Link>
        </div>
      </header>

      <div className="resume-privacy" role="note">
        <strong>Private by default.</strong> Personal questions, answers, feedback, and preparation notes are stored with your interview records.
        The shared bank receives only the question, category, and optional difficulty after your explicit confirmation.
        Contributions are moderated before publication; do not share confidential or identifying material.
      </div>

      <div className="filters">
        <input aria-label="Search interview questions" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search questions…" />
        <select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {INTERVIEW_QUESTION_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>

      <section className="card question-bank-section">
        <div className="resume-card-head">
          <div><h2>My private questions</h2><p className="hint">Only your own interview records are shown here.</p></div>
          <span className="chip">{visiblePersonal.length}</span>
        </div>
        {visiblePersonal.length ? (
          <ul className="question-list">
            {visiblePersonal.map(({ id, category: itemCategory, question: text, answer, difficulty, feedback, prepNotes, interview, application }) => (
              <li key={`${interview.id}:${id}`} className="question-item">
                <div className="question-title">
                  <span className="chip bl">{itemCategory}</span>
                  {difficulty && <span className="chip">{difficulty}</span>}
                  {interview.isSample && <span className="chip sample-chip">QA sample</span>}
                  <span className="hint">{application ? `${application.company} · ${application.role}` : "Application unavailable"} · {interview.round}</span>
                </div>
                <strong>{text}</strong>
                {answer && <p><b>{interview.isSample ? "Sample answer:" : "Your answer:"}</b> {answer}</p>}
                {feedback && <p><b>Feedback:</b> {feedback}</p>}
                {prepNotes && <p><b>Prep notes:</b> {prepNotes}</p>}
                <button className="btn sm" type="button" onClick={() => prepareShare({ question: text, category: itemCategory, difficulty })}>Share this question anonymously…</button>
              </li>
            ))}
          </ul>
        ) : <p className="empty">No matching personal questions yet. Add questions to an interview round first.</p>}
      </section>

      <section className="card question-bank-section">
        <div className="resume-card-head">
          <div><h2>Shared questions</h2><p className="hint">Only approved anonymous questions appear here.</p></div>
          <span className="chip">{visibleShared.length}</span>
        </div>
        {!sharedAvailable && <p className="hint">Shared contributions are unavailable until the database and sign-in service are configured. Your private question bank still works locally.</p>}
        {sharedAvailable && visibleShared.length === 0 && <p className="empty">No approved questions match these filters.</p>}
        {visibleShared.length > 0 && (
          <ul className="question-list">
            {visibleShared.map((item) => (
              <li key={item.id} className="question-item">
                <div className="question-title"><span className="chip te">{item.category}</span>{item.difficulty && <span className="chip">{item.difficulty}</span>}</div>
                <strong>{item.question}</strong>
                <button className="btn sm" type="button" onClick={() => prepareShare(item)}>Suggest a similar question</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card question-bank-section" id="share-question">
        <h2>Contribute anonymously</h2>
        <p className="hint">Your answer, notes, company, job, name, and email are not submitted. A moderator reviews every contribution.</p>
        <form className="question-share-form" onSubmit={submitContribution}>
          <label>
            Interview question
            <textarea required minLength={12} maxLength={1500} rows={4} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Remove names, employer-only details, and confidential information." />
          </label>
          <div className="two">
            <label>
              Category
              <select value={shareCategory} onChange={(event) => setShareCategory(event.target.value as InterviewQuestionCategory)}>
                {INTERVIEW_QUESTION_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              Difficulty (optional)
              <select value={shareDifficulty} onChange={(event) => setShareDifficulty(event.target.value)}>
                <option value="">Not specified</option><option>Easy</option><option>Medium</option><option>Hard</option>
              </select>
            </label>
          </div>
          <label className="question-consent">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required />
            <span>I removed identifying or confidential details and agree to share this question anonymously for moderation.</span>
          </label>
          <p className="hint">Automated checks can flag emails, phone numbers, and URLs but cannot guarantee confidentiality. Human moderation is required.</p>
          <button type="submit" className="btn pri" disabled={busy || !consent || question.trim().length < 12}>{busy ? "Submitting…" : "Submit for moderation"}</button>
          {message && <p role="status" className="resume-message">{message}</p>}
        </form>
      </section>
    </section>
  );
}
