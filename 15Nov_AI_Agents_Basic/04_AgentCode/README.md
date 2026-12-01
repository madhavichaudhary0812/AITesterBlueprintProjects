# Intelligent Test Plan Agent

Enter a Jira issue ID → backend fetches it (read-only) → LLM (Groq or Ollama) fills the `02_Plan/TestPlan.md` template → plan is shown in the UI.

## Run
```bash
npm install
npm start          # http://localhost:3000
```
Requires Node 18+.

## Config
The backend reads `../VibeCoding/01_IntelligentTestPlanAIAgent/03_Implementation/.config` (override with `CONFIG_PATH`):
`JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_TOKEN`, `GROQ_API_KEY`, optional `GROQ_MODEL`, `OLLAMA_URL`, `OLLAMA_MODEL`, `LLM_PROVIDER`, `PORT`.
Secrets stay on the server; values typed in Settings are kept in server memory only after a successful test.

## Structure
- `src/backend/server.js` — Express API (`/api/generate`, `/api/settings`, `/api/test-jira`, `/api/test-llm`)
- `src/frontend/` — React (CDN, no build step) UI matching `01_Design/testPlanChatBot.png`

## Notes
- LLM calls use `temperature: 0` and a fixed seed; output can still vary slightly.
- Generated plans are drafts; missing info is marked "Insufficient information to determine."

## Load .env at runtime
Settings → **Load .env file** reads `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_TOKEN`, `GROQ_API_KEY`, `LLM_PROVIDER`, `GROQ_MODEL`, `OLLAMA_URL`, `OLLAMA_MODEL`.
Values stay in the open tab's memory (no browser storage) and are sent to the backend with each request.

## Deploy (Vercel)
`vercel deploy --prod` — `api/index.js` wraps the Express app; `vercel.json` serves `src/frontend` as static files.
Server-side credentials are optional (set them as Vercel env vars); otherwise users load their own `.env`.
