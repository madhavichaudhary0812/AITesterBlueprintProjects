const { useState, useEffect } = React;
const html = htm.bind(React.createElement);

async function api(url, body) {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Request failed (HTTP ${r.status})`);
  return data;
}

// .env keys -> settings fields
const ENV_MAP = {
  JIRA_BASE_URL: 'jiraUrl', JIRA_EMAIL: 'jiraEmail', JIRA_TOKEN: 'jiraToken', GROQ_API_KEY: 'groqKey',
  GROQ_MODEL: 'groqModel', OLLAMA_URL: 'ollamaUrl', OLLAMA_MODEL: 'ollamaModel', LLM_PROVIDER: 'provider',
};
function parseEnv(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && ENV_MAP[m[1]]) out[ENV_MAP[m[1]]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

function MainPage({ settings }) {
  const [key, setKey] = useState('');
  const [state, setState] = useState({ status: 'empty' });

  async function generate(e) {
    e.preventDefault();
    if (state.status === 'loading') return;
    if (!key.trim()) return setState({ status: 'error', error: 'Enter a Jira issue ID (e.g. PROJ-123).' });
    setState({ status: 'loading' });
    try { setState({ status: 'success', ...(await api('/api/generate', { issueKey: key, ...settings })) }); }
    catch (err) { setState({ status: 'error', error: err.message }); }
  }

  return html`
    <section class="panel main">
      <h2 class="panel-title">Main page</h2>
      <div class="reply-card">
        <h3>Reply with Test Plan</h3>
        <div class="reply-body">
          ${state.status === 'empty' && html`<p class="muted">Enter a Jira ticket below and click Generate.</p>`}
          ${state.status === 'loading' && html`<p class="muted"><span class="spinner"></span> Fetching Jira issue and generating test plan…</p>`}
          ${state.status === 'error' && html`<p class="error">⚠ ${state.error}</p>`}
          ${state.status === 'success' && html`
            <p class="source">Source: <a href=${state.issue.url} target="_blank" rel="noreferrer">${state.issue.key}</a> — ${state.issue.summary}</p>
            <div class="md" dangerouslySetInnerHTML=${{ __html: DOMPurify.sanitize(marked.parse(state.plan)) }}></div>`}
        </div>
      </div>
      <form class="prompt" onSubmit=${generate}>
        <input placeholder="Prompt (JIRA Ticket)" value=${key} onInput=${e => setKey(e.target.value)} />
        <button disabled=${state.status === 'loading'} title="Generate Test Plan">
          ${state.status === 'loading' ? 'Generating…' : '✨ Generate'}
        </button>
      </form>
    </section>`;
}

function SettingsPage({ f, setF }) {
  const [meta, setMeta] = useState({});
  const [jiraMsg, setJiraMsg] = useState(null);
  const [llmMsg, setLlmMsg] = useState(null);
  const [envMsg, setEnvMsg] = useState(null);
  const [busy, setBusy] = useState('');

  useEffect(() => { api('/api/settings').then(s => { setMeta(s); setF(x => ({ ...x, provider: s.provider })); }).catch(() => {}); }, []);
  const set = k => e => setF({ ...f, [k]: e.target.value });

  async function loadEnv(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const vals = parseEnv(await file.text());
    const n = Object.keys(vals).length;
    if (!n) return setEnvMsg({ ok: false, text: 'No supported keys found in file.' });
    setF(x => ({ ...x, ...vals }));
    setEnvMsg({ ok: true, text: `Loaded ${n} value(s) from ${file.name} (kept in this tab only)` });
  }

  async function test(kind, setMsg) {
    setBusy(kind); setMsg(null);
    try { setMsg({ ok: true, text: (await api(`/api/test-${kind}`, f)).message }); }
    catch (err) { setMsg({ ok: false, text: err.message }); }
    setBusy('');
  }

  const Msg = ({ m }) => m && html`<p class=${m.ok ? 'ok' : 'error'}><span class="dot"></span>${m.text}</p>`;

  return html`
    <section class="panel settings">
      <h2 class="panel-title dark">Settings</h2>
      <div class="card">
        <label class="btn-light">📄 Load .env file<input type="file" accept=".env,.config,.txt,text/plain" hidden onChange=${loadEnv} /></label>
        <${Msg} m=${envMsg} />
      </div>
      <div class="card">
        <h3>JIRA Connection</h3>
        <div class="row">
          <input type="password" placeholder=${meta.jiraTokenSet ? 'Token (set on server)' : 'Token'} value=${f.jiraToken} onInput=${set('jiraToken')} />
          <input placeholder=${meta.jiraEmailSet ? 'Email (set on server)' : 'Email'} value=${f.jiraEmail} onInput=${set('jiraEmail')} />
        </div>
        <input placeholder=${meta.jiraUrlSet ? 'URL (set on server)' : 'URL'} value=${f.jiraUrl} onInput=${set('jiraUrl')} />
        <button class="btn-dark" disabled=${!!busy} onClick=${() => test('jira', setJiraMsg)}>
          ${busy === 'jira' ? 'Testing…' : 'Test Connection'}
        </button>
        <${Msg} m=${jiraMsg} />
      </div>
      <div class="card">
        <h3>LLM Configuration</h3>
        <label class="radio"><input type="radio" checked=${f.provider === 'ollama'} onChange=${() => setF({ ...f, provider: 'ollama' })} /> 1. Ollama Connection</label>
        <label class="radio"><input type="radio" checked=${f.provider === 'groq'} onChange=${() => setF({ ...f, provider: 'groq' })} /> 2. Groq.com (API Key)</label>
        ${f.provider === 'groq' && html`<input class="indent" type="password" placeholder=${meta.groqKeySet ? 'API key (set on server)' : 'API key'} value=${f.groqKey} onInput=${set('groqKey')} />`}
        <button class="btn-grad" disabled=${!!busy} onClick=${() => test('llm', setLlmMsg)}>
          ${busy === 'llm' ? 'Testing…' : 'Test Local LLM or Test Groq.com'}
        </button>
        <${Msg} m=${llmMsg} />
      </div>
    </section>`;
}

function App() {
  // Held in memory only — never written to browser storage.
  const [f, setF] = useState({ jiraToken: '', jiraEmail: '', jiraUrl: '', provider: 'groq', groqKey: '' });
  return html`<div class="layout"><${MainPage} settings=${f} /><${SettingsPage} f=${f} setF=${setF} /></div>`;
}

ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`);
