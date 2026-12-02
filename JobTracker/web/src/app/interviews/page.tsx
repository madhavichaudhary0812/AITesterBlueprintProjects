"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useApplications, useInterviews } from "@/lib/hooks";
import { db } from "@/lib/db";
import { nowIso } from "@/lib/dates";
import { INTERVIEW_QUESTION_CATEGORIES, INTERVIEW_ROUND_TYPES, type Application, type Interview, type InterviewQuestion, type InterviewQuestionCategory, type InterviewQuestionDifficulty, type InterviewRoundType } from "@/lib/types";
import { useToast } from "@/components/Toast";
import { LoadSampleWorkspaceButton } from "@/components/LoadSampleWorkspaceButton";

const DIFFICULTIES: InterviewQuestionDifficulty[] = ["Easy", "Medium", "Hard"];
const EMPTY_APPLICATIONS: Application[] = [];
const localInputDate = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export default function InterviewsPage() {
  const applications = useApplications() ?? EMPTY_APPLICATIONS;
  const interviews = useInterviews();
  const toast = useToast();
  const [applicationId, setApplicationId] = useState("");
  const [round, setRound] = useState<InterviewRoundType>("HR");
  const [startsAt, setStartsAt] = useState(localInputDate);
  const [mode, setMode] = useState("Video");
  const [interviewer, setInterviewer] = useState("");
  const [formError, setFormError] = useState("");

  const appById = useMemo(() => new Map(applications.map((app) => [app.id, app])), [applications]);
  const sortedInterviews = [...interviews].sort((a, b) => b.startsAt.localeCompare(a.startsAt));

  async function addRound(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const app = appById.get(applicationId);
    if (!app) {
      setFormError("Choose the job application for this round.");
      return;
    }
    if (!startsAt || Number.isNaN(new Date(startsAt).getTime())) {
      setFormError("Enter a valid interview date and time.");
      return;
    }
    const created: Interview = {
      id: crypto.randomUUID(),
      applicationId,
      round,
      mode,
      startsAt: new Date(startsAt).toISOString(),
      interviewer: interviewer.trim(),
      notes: "",
      updatedAt: nowIso(),
      deleted: false,
      isSample: false,
      questions: [],
    };
    await db.interviews.add(created);
    setInterviewer("");
    setFormError("");
    toast(`${round} interview round added for ${app.company}.`);
  }

  return (
    <section className="view interview-page">
      <header className="head">
        <div>
          <h1>Interviews</h1>
          <p className="sub">Track each round, the questions asked, your answers, feedback, and preparation notes.</p>
        </div>
        <div className="resume-actions">
          {interviews.length === 0 && <LoadSampleWorkspaceButton />}
          <Link className="btn sm" href="/question-bank">Interview Questions</Link>
        </div>
      </header>

      <section className="card interview-add">
        <h2>Add an interview round</h2>
        {applications.length === 0 ? (
          <p className="empty">Add a job application before recording an interview round.</p>
        ) : (
          <form className="interview-round-form" onSubmit={addRound}>
            <label>
              Company and role
              <select required value={applicationId} onChange={(event) => setApplicationId(event.target.value)}>
                <option value="">Choose an application</option>
                {applications.map((app) => <option key={app.id} value={app.id}>{app.company} · {app.role}</option>)}
              </select>
            </label>
            <label>
              Round type
              <select value={round} onChange={(event) => setRound(event.target.value as InterviewRoundType)}>
                {INTERVIEW_ROUND_TYPES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              Date and time
              <input type="datetime-local" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
            </label>
            <label>
              Interview mode
              <select value={mode} onChange={(event) => setMode(event.target.value)}>
                <option>Video</option><option>Phone</option><option>On-site</option><option>Other</option>
              </select>
            </label>
            <label className="interview-full">
              Interviewer (optional)
              <input value={interviewer} onChange={(event) => setInterviewer(event.target.value)} maxLength={120} />
            </label>
            {formError && <p className="err interview-full" role="alert">{formError}</p>}
            <button type="submit" className="btn pri interview-full">Add round</button>
          </form>
        )}
      </section>

      <div className="interview-list-head">
        <h2>Your interview rounds</h2>
        <span className="chip">{sortedInterviews.length}</span>
      </div>
      {sortedInterviews.length === 0 ? (
        <div className="card emptyc">
          <h3>No interview rounds yet</h3>
          <p className="sub">Add a round above. Your questions and answers remain private unless you explicitly submit one question to the shared bank.</p>
        </div>
      ) : (
        <div className="interview-list">
          {sortedInterviews.map((item) => (
            <InterviewRoundCard key={item.id} interview={item} application={appById.get(item.applicationId)} />
          ))}
        </div>
      )}
    </section>
  );
}

function InterviewRoundCard({ interview, application }: { interview: Interview; application?: { company: string; role: string } }) {
  const toast = useToast();
  const [editing, setEditing] = useState<InterviewQuestion | null>(null);
  const [category, setCategory] = useState<InterviewQuestionCategory>("Technical");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [difficulty, setDifficulty] = useState<InterviewQuestionDifficulty | "">("");
  const [feedback, setFeedback] = useState("");
  const [prepNotes, setPrepNotes] = useState("");
  const [error, setError] = useState("");

  const clearForm = () => {
    setEditing(null);
    setCategory("Technical");
    setQuestion("");
    setAnswer("");
    setDifficulty("");
    setFeedback("");
    setPrepNotes("");
    setError("");
  };

  const editQuestion = (item: InterviewQuestion) => {
    setEditing(item);
    setCategory(item.category);
    setQuestion(item.question);
    setAnswer(item.answer);
    setDifficulty(item.difficulty ?? "");
    setFeedback(item.feedback ?? "");
    setPrepNotes(item.prepNotes ?? "");
    setError("");
  };

  async function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text) {
      setError("Enter the question before saving.");
      return;
    }
    const saved: InterviewQuestion = {
      id: editing?.id ?? crypto.randomUUID(),
      category,
      question: text,
      answer: answer.trim(),
      difficulty: difficulty || undefined,
      feedback: feedback.trim() || undefined,
      prepNotes: prepNotes.trim() || undefined,
      askedAt: editing?.askedAt ?? nowIso(),
    };
    const current = interview.questions ?? [];
    const questions = editing
      ? current.map((item) => item.id === editing.id ? saved : item)
      : [...current, saved];
    await db.interviews.update(interview.id, { questions, updatedAt: nowIso() });
    toast(editing ? "Interview question updated." : "Interview question saved privately.");
    clearForm();
  }

  async function removeQuestion(item: InterviewQuestion) {
    const previous = interview.questions ?? [];
    await db.interviews.update(interview.id, { questions: previous.filter((questionItem) => questionItem.id !== item.id), updatedAt: nowIso() });
    toast("Interview question deleted.", async () => {
      await db.interviews.update(interview.id, { questions: previous, updatedAt: nowIso() });
    });
  }

  const when = new Date(interview.startsAt);
  return (
    <article className="card interview-round">
      <header className="interview-round-head">
        <div>
          {interview.isSample && <span className="chip sample-chip">QA sample</span>}
          <span className="chip bl">{interview.round}</span>
          <h3>{application?.company ?? "Application"} · {application?.role ?? "Unavailable"}</h3>
          <p className="hint">{Number.isNaN(when.getTime()) ? "Date unavailable" : when.toLocaleString()} · {interview.mode}{interview.interviewer ? ` · ${interview.interviewer}` : ""}</p>
        </div>
        <span className="chip">{interview.questions?.length ?? 0} questions</span>
      </header>

      {interview.questions?.length ? (
        <ul className="interview-question-list">
          {interview.questions.map((item) => (
            <li key={item.id}>
              <div className="question-title">
                <span className="chip te">{item.category}</span>
                {item.difficulty && <span className="chip">{item.difficulty}</span>}
              </div>
              <strong>{item.question}</strong>
              {item.answer && <p><b>{interview.isSample ? "Sample answer:" : "Your answer:"}</b> {item.answer}</p>}
              {item.feedback && <p><b>Feedback:</b> {item.feedback}</p>}
              {item.prepNotes && <p><b>Preparation notes:</b> {item.prepNotes}</p>}
              <div className="inlineform">
                <button className="btn sm" type="button" onClick={() => editQuestion(item)}>Edit</button>
                <button className="btn sm ghost" type="button" onClick={() => removeQuestion(item)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="empty">No questions recorded for this round.</p>}

      <form className="interview-question-form" onSubmit={saveQuestion}>
        <h3>{editing ? "Edit question" : "Record a question"}</h3>
        <label>
          Question category
          <select value={category} onChange={(event) => setCategory(event.target.value as InterviewQuestionCategory)}>
            {INTERVIEW_QUESTION_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>
          Question asked
          <textarea required maxLength={2000} rows={3} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Record the interview question…" />
        </label>
        <div className="two">
          <label>
            Difficulty
            <select value={difficulty} onChange={(event) => setDifficulty(event.target.value as InterviewQuestionDifficulty | "")}>
              <option value="">Not rated</option>{DIFFICULTIES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>
            Your answer (optional)
            <textarea maxLength={5000} rows={3} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="What did you answer?" />
          </label>
        </div>
        <div className="two">
          <label>
            Feedback (optional)
            <textarea maxLength={2000} rows={3} value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Interviewer feedback or your reflection" />
          </label>
          <label>
            Preparation notes (optional)
            <textarea maxLength={2000} rows={3} value={prepNotes} onChange={(event) => setPrepNotes(event.target.value)} placeholder="What to prepare or revisit" />
          </label>
        </div>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="inlineform">
          <button className="btn pri" type="submit">{editing ? "Save question" : "Add question"}</button>
          {editing && <button className="btn" type="button" onClick={clearForm}>Cancel edit</button>}
        </div>
      </form>
    </article>
  );
}
