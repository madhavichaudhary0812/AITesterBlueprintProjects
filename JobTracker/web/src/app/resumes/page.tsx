"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { useAccount } from "@/components/Account";
import { Modal } from "@/components/Modal";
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
  const { account, authAvailable, signIn } = useAccount();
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
  const [aiBusy, setAiBusy] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiConfirmationOpen, setAiConfirmationOpen] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/config", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load feature settings.");
        return (await response.json()) as { ai?: boolean };
      })
      .then((config) => {
        if (active) setAiConfigured(config.ai === true);
      })
      .catch(() => {
        if (active) setAiConfigured(false);
      });
    return () => { active = false; };
  }, []);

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
    setAiConfirmationOpen(false);
    setMessage("");
  }

  function phaseDisclosure() {
    if (phase === 1) return "This sends your resume text.";
    if (phase === 2) return "This sends your resume text and the Phase 1 review you pasted.";
    return "This sends your resume text, job description text or link, Phase 1 review, and Phase 2 answers.";
  }

  async function runCloudflareAnalysis() {
    setAiBusy(true);
    setAiConfirmationOpen(false);
    setMessage("Sending the selected phase to Cloudflare AI…");
    const body: Record<string, string | number> = { phase, resume: resumeText };
    if (phase === 2) body.phaseOneReview = phaseOneReview;
    if (phase === 3) {
      body.jobDescription = jobText;
      body.jobUrl = jobUrl;
      body.phaseOneReview = phaseOneReview;
      body.missingFactAnswers = missingFactAnswers;
    }

    try {
      const response = await fetch("/api/ai/resume-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        setMessage("The AI service returned an unreadable response. The manual prompt workflow is still available.");
        return;
      }

      if (!response.ok) {
        const error = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Cloudflare AI could not complete this request. The manual prompt workflow is still available.";
        setMessage(error);
        return;
      }

      if (typeof payload !== "object" || payload === null || !("response" in payload) || typeof payload.response !== "string") {
        setMessage("The AI service returned an invalid response. The manual prompt workflow is still available.");
        return;
      }

      if (phase === 1) setPhaseOneReview(payload.response);
      if (phase === 2) setPhaseTwoTemplate(payload.response);
      if (phase === 3) setPhaseThreeAnalysis(payload.response);
      setMessage(`Cloudflare AI completed Phase ${phase}. Verify every claim; AI output may be inaccurate.`);
    } catch {
      setMessage("Could not reach Cloudflare AI. The manual prompt workflow is still available.");
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <section className="view resume-studio">
      <header className="head resume-head">
        <div>
          <h1>Resume &amp; JD Studio</h1>
          <p className="sub">Review your resume, collect missing facts, and compare it with a job description.</p>
        </div>
        <span className="chip am">Manual workflow + optional Cloudflare AI</span>
      </header>

      <div className="resume-privacy" role="note">
        <strong>Your files are read in this browser.</strong> The app does not save resume, JD, or AI response text.
        Manual prompts stay in the page until you choose to copy them. Optional Cloudflare AI sends only the current phase&apos;s
        relevant text after you confirm each request; the app stores quota counters only. Review Cloudflare&apos;s terms and verify
        every result. Manual prompt-and-paste remains available.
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
        <button className="btn ghost" type="button" onClick={clearStudio} disabled={busy || aiBusy}>Clear page</button>
      </div>

      <div className="resume-ai-status">
        {!aiConfigured && <p className="hint">Cloudflare AI is not configured on this server. Manual prompt-and-paste is ready to use.</p>}
        {aiConfigured && !account && authAvailable && (
          <button type="button" className="btn sm" onClick={signIn}>Sign in to use Cloudflare AI</button>
        )}
        {aiConfigured && !authAvailable && <p className="hint">Email sign-in is not configured. Manual prompt-and-paste is ready to use.</p>}
        {aiConfigured && account && <p className="hint">Optional Cloudflare AI is ready. Limits: 3 requests per account/day and 10 total app requests/day (UTC). Confirm each request.</p>}
      </div>

      {message && <p className="resume-message" role="status">{message}</p>}

      {prompt && (
        <section className="card resume-workflow-card" aria-live="polite">
          <div className="resume-card-head">
            <div>
              <span className="chip bl">Phase {phase}</span>
              <h2>{PHASES[phase - 1].title}</h2>
              <p className="hint">Use the manual prompt workflow, or optionally request Cloudflare AI. Results are not verified facts.</p>
            </div>
            <div className="resume-ai-actions">
              <button type="button" className="btn pri" onClick={() => setAiConfirmationOpen(true)} disabled={!aiConfigured || !account || busy || aiBusy}>
                {aiBusy ? "Analyzing…" : "Analyze with Cloudflare AI"}
              </button>
              <button type="button" className="btn" onClick={copyPrompt}>Copy prompt</button>
            </div>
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
              <p className="resume-phase4-note"><strong>Phase 4 is not implemented.</strong> Tailored resume generation and final PDF/DOCX export remain out of scope.</p>
            </div>
          )}
        </section>
      )}

      <Modal
        open={aiConfirmationOpen}
        onClose={() => setAiConfirmationOpen(false)}
        label={`Send Phase ${phase} content to Cloudflare AI`}
      >
        <div className="modal-head">
          <div><h2>Send Phase {phase} to Cloudflare AI?</h2><p className="hint">{phaseDisclosure()}</p></div>
          <button type="button" className="btn sm ghost" onClick={() => setAiConfirmationOpen(false)} aria-label="Close">Close</button>
        </div>
        <p className="hint">The text will be sent to Cloudflare Workers AI to generate this analysis. The app does not save the content, but Cloudflare processes the request. Workers Free currently includes 10,000 Neurons/day; Workers Paid can incur charges above it, and app request limits do not guarantee zero cost. Use Workers Free if zero spend is required. Daily limits reset at 00:00 UTC.</p>
        <div className="resume-ai-actions">
          <button type="button" className="btn pri" onClick={() => void runCloudflareAnalysis()} disabled={aiBusy}>
            {aiBusy ? "Sending…" : "Send to Cloudflare AI"}
          </button>
          <button type="button" className="btn" onClick={() => setAiConfirmationOpen(false)} disabled={aiBusy}>Cancel</button>
        </div>
      </Modal>
    </section>
  );
}
