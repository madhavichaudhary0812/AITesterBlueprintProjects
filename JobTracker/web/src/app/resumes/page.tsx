"use client";

import { useState, type ChangeEvent } from "react";
import { buildResumeStudioPrompt, extractResumeText, type ResumeStudioPhase } from "@/lib/resumeStudio";

const SAMPLE_RESUME = `Jordan Example
QA Automation Engineer

Experience
- Built browser automation suites with Playwright and TypeScript.
- Reported release defects and collaborated with developers on fixes.
- Improved regression coverage across a sample e-commerce product.

Skills
Playwright, TypeScript, API testing, SQL`;

const SAMPLE_JD = `QA Automation Engineer, Example Company

Must have: browser automation with Playwright or a similar tool, API testing, SQL.
Responsibilities: maintain test suites and collaborate with engineering on release quality.
Nice to have: mentoring experience.`;

const SAMPLE_REVIEW = `1. Overall Result: 8.5/10
2. Effectivity: 8.6/10 ✅ Playwright and TypeScript experience is clear.
3. Layout and Design: 8.2/10 🙈 No dates or section hierarchy were supplied in this sample.
4. Content Relevance: 8.7/10 ✅ Browser automation, API testing, and SQL match the sample role.
5. Grammar and Syntax: 8.8/10 ✅ The sample wording is concise.
6. Impact: 8.1/10 🙈 No verified metrics were supplied.

Contradictions: Insufficient information to determine.`;

const SAMPLE_ANSWERS = `Metric for regression coverage change: skip
Employment dates and scope: skip
Mentoring testers: no`;

const PHASES: { id: ResumeStudioPhase; title: string; detail: string }[] = [
  { id: 1, title: "Resume review", detail: "Scorecard and consistency check" },
  { id: 2, title: "Missing facts", detail: "One fill-in template" },
  { id: 3, title: "JD analysis", detail: "Requirements and gap table" },
];

export default function Page() {
  const [resumeText, setResumeText] = useState("");
  const [resumeName, setResumeName] = useState("");
  const [jobText, setJobText] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [phase, setPhase] = useState<ResumeStudioPhase>(1);
  const [prompt, setPrompt] = useState("");
  const [phaseOneReview, setPhaseOneReview] = useState("");
  const [phaseTwoTemplate, setPhaseTwoTemplate] = useState("");
  const [missingFactAnswers, setMissingFactAnswers] = useState("");
  const [phaseThreeAnalysis, setPhaseThreeAnalysis] = useState("");
  const [isSample, setIsSample] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setMessage("");
    try {
      const text = await extractResumeText(file);
      setResumeText(text);
      setResumeName(file.name);
      setIsSample(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not read the selected file.");
    } finally {
      setBusy(false);
    }
  }

  function makePrompt(nextPhase: ResumeStudioPhase) {
    try {
      const next = buildResumeStudioPrompt(nextPhase, { resume: resumeText, jobDescription: jobText, jobUrl, phaseOneReview, missingFactAnswers });
      setPrompt(next);
      setPhase(nextPhase);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create the prompt.");
    }
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setMessage("Prompt copied. Review it before pasting it into an external AI tool.");
    } catch {
      setMessage("Clipboard access was unavailable. Select and copy the prompt text manually.");
    }
  }

  function loadSample() {
    setResumeText(SAMPLE_RESUME);
    setResumeName("sample-resume.txt");
    setJobText(SAMPLE_JD);
    setJobUrl("");
    setPhaseOneReview("");
    setPhaseTwoTemplate("");
    setMissingFactAnswers("");
    setPhaseThreeAnalysis("");
    setPrompt("");
    setIsSample(true);
    setMessage("Synthetic sample data loaded. It is not a real resume or job description.");
    const next = buildResumeStudioPrompt(1, { resume: SAMPLE_RESUME, jobDescription: SAMPLE_JD, jobUrl: "" });
    setPrompt(next);
    setPhase(1);
  }

  function clearStudio() {
    setResumeText("");
    setResumeName("");
    setJobText("");
    setJobUrl("");
    setPhaseOneReview("");
    setPhaseTwoTemplate("");
    setMissingFactAnswers("");
    setPhaseThreeAnalysis("");
    setPrompt("");
    setPhase(1);
    setIsSample(false);
    setMessage("");
  }

  return (
    <section className="view resume-studio">
      <header className="head resume-head">
        <div>
          <h1>Resume &amp; JD Studio</h1>
          <p className="sub">Review your resume, collect missing facts, and compare it with a job description.</p>
        </div>
        <span className="chip am">No AI calls from Job Tracker</span>
      </header>

      <div className="resume-privacy" role="note">
        <strong>Your files are read in this browser.</strong> Text stays in page memory and is not saved or uploaded.
        Prompts include the resume and JD only when you choose to copy them. An external AI provider may receive that content;
        review its privacy, retention, and billing terms before pasting.
      </div>

      <ol className="resume-steps" aria-label="Resume workflow phases">
        {PHASES.map((item) => (
          <li key={item.id} className={phase === item.id ? "current" : phase > item.id ? "complete" : ""}>
            <span>{item.id}</span><div><strong>{item.title}</strong><small>{item.detail}</small></div>
          </li>
        ))}
      </ol>

      <div className="resume-input-grid">
        <section className="card resume-card">
          <div className="resume-card-head">
            <div><h2>1. Resume</h2><p className="hint">Upload a PDF, DOCX, TXT, or Markdown file, or paste text.</p></div>
            {isSample && <span className="chip am">Sample</span>}
          </div>
          <label className="resume-upload">
            <span>{busy ? "Reading file…" : "Choose resume file"}</span>
            <input type="file" accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown" onChange={onFileChange} disabled={busy} />
          </label>
          {resumeName && <p className="hint">Loaded locally: {resumeName}</p>}
          <label>
            Resume text
            <textarea rows={11} value={resumeText} onChange={(event) => { setResumeText(event.target.value); setResumeName(""); setIsSample(false); }} placeholder="Paste your resume text here…" autoComplete="off" />
          </label>
        </section>

        <section className="card resume-card">
          <div className="resume-card-head">
            <div><h2>2. Job description</h2><p className="hint">Paste the JD, add a link, or provide both.</p></div>
            {isSample && <span className="chip am">Sample</span>}
          </div>
          <label>
            Job description text
            <textarea rows={8} value={jobText} onChange={(event) => { setJobText(event.target.value); setIsSample(false); }} placeholder="Paste the complete job description here…" autoComplete="off" />
          </label>
          <label>
            Job description link
            <input type="url" value={jobUrl} onChange={(event) => { setJobUrl(event.target.value); setIsSample(false); }} placeholder="https://company.example/jobs/role" autoComplete="url" />
          </label>
          <p className="hint">The Studio does not fetch links. Include the JD text for reliable analysis; the link is kept as a reference in the prompt.</p>
        </section>
      </div>

      <div className="resume-actions">
        <button className="btn pri" type="button" onClick={loadSample}>Load sample workflow</button>
        <button className="btn" type="button" onClick={() => makePrompt(1)} disabled={busy || !resumeText.trim()}>Create Phase 1 prompt</button>
        <button className="btn ghost" type="button" onClick={clearStudio}>Clear page</button>
      </div>

      {message && <p className="resume-message" role="status">{message}</p>}

      {prompt && (
        <section className="card resume-workflow-card" aria-live="polite">
          <div className="resume-card-head">
            <div>
              <span className="chip bl">Phase {phase}</span>
              <h2>{PHASES[phase - 1].title}</h2>
              <p className="hint">Copy this prompt to an AI tool you choose, then paste its response below. The app does not call an AI provider.</p>
            </div>
            <button type="button" className="btn pri" onClick={copyPrompt}>Copy prompt</button>
          </div>
          <label>
            Prompt preview
            <textarea className="resume-prompt" rows={12} value={prompt} readOnly />
          </label>
          <div className="resume-external-links" aria-label="External AI tools">
            <span className="hint">Open your chosen tool:</span>
            <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT</a>
            <a href="https://claude.ai/" target="_blank" rel="noopener noreferrer">Claude</a>
            <a href="https://gemini.google.com/" target="_blank" rel="noopener noreferrer">Gemini</a>
          </div>

          {phase === 1 && (
            <div className="resume-response">
              <label>
                Paste Phase 1 review response
                <textarea rows={8} value={phaseOneReview} onChange={(event) => setPhaseOneReview(event.target.value)} placeholder="Paste the review response from your external tool…" />
              </label>
              {isSample && <button className="btn sm" type="button" onClick={() => setPhaseOneReview(SAMPLE_REVIEW)}>Insert illustrative sample response</button>}
              <button className="btn" type="button" onClick={() => makePrompt(2)} disabled={!phaseOneReview.trim()}>Continue to Phase 2</button>
            </div>
          )}

          {phase === 2 && (
            <div className="resume-response">
              <label>
                Paste the Phase 2 fill-in template
                <textarea rows={6} value={phaseTwoTemplate} onChange={(event) => setPhaseTwoTemplate(event.target.value)} placeholder="Paste the single fill-in template from your external tool…" />
              </label>
              <label>
                Your answers (write “skip” for unknown facts)
                <textarea rows={6} value={missingFactAnswers} onChange={(event) => setMissingFactAnswers(event.target.value)} placeholder="Fill in facts you can verify…" />
              </label>
              {isSample && <button className="btn sm" type="button" onClick={() => { setPhaseTwoTemplate("Example: Confirm employment dates, scope, and any verified impact metrics. Write skip where unknown."); setMissingFactAnswers(SAMPLE_ANSWERS); }}>Insert illustrative sample answers</button>}
              <button className="btn" type="button" onClick={() => makePrompt(3)} disabled={!missingFactAnswers.trim()}>Create Phase 3 prompt</button>
            </div>
          )}

          {phase === 3 && (
            <div className="resume-response">
              <label>
                Paste Phase 3 JD analysis
                <textarea rows={9} value={phaseThreeAnalysis} onChange={(event) => setPhaseThreeAnalysis(event.target.value)} placeholder="Paste the JD analysis and gap table from your external tool…" />
              </label>
              {isSample && <button className="btn sm" type="button" onClick={() => setPhaseThreeAnalysis("Role type: Individual contributor.\\n\\n| JD requirement | Match | Action |\\n|---|---|---|\\n| Playwright | ✅ Strong | Lead with verified automation work. |\\n| API testing and SQL | 🟡 Implied | Confirm depth with examples. |\\n| Mentoring | ❌ Missing | Add only if true; otherwise omit. |")}>Insert illustrative sample analysis</button>}
              <p className="resume-phase4-note"><strong>Phase 4 is not implemented.</strong> Tailored resume generation and final PDF/DOCX export are excluded until the AI approach and budget are approved.</p>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
