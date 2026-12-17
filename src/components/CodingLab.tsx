import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Play,
  ShieldCheck,
  Square,
  Terminal,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { exportTextFile } from '../lib/exportUtils';
import type { ModulePromptOptions } from '../shared/validation';
import { MarkdownRenderer } from './MarkdownRenderer';

type CodingMode =
  | 'HTML Generator'
  | 'CSS Generator'
  | 'JavaScript Generator'
  | 'Python Assistant'
  | 'Code Debugger'
  | 'Code Explainer'
  | 'Website Generator';

interface CodingLabProps {
  isStreaming: boolean;
  outputText: string;
  error: string | null;
  requiresSignIn: boolean;
  onRunCoding: (prompt: string, options: ModulePromptOptions) => Promise<void>;
  onStopStreaming: () => void;
  onClearError: () => void;
  onRequestSignIn: () => Promise<void>;
}

const CODING_MODES: Array<{ id: CodingMode; lang: string }> = [
  { id: 'Website Generator', lang: 'HTML / CSS / JS' },
  { id: 'HTML Generator', lang: 'HTML5' },
  { id: 'CSS Generator', lang: 'CSS3 / Tailwind' },
  { id: 'JavaScript Generator', lang: 'JavaScript' },
  { id: 'Python Assistant', lang: 'Python' },
  { id: 'Code Debugger', lang: 'Multi-language' },
  { id: 'Code Explainer', lang: 'Multi-language' },
];

const DEFAULT_SANDBOX_DEMO = `<!doctype html>
<html lang="en">
<head>
<style>
  body { margin:0; font-family: system-ui, sans-serif; background:#090f1e; color:#f1f5f9; display:grid; place-items:center; min-height:100vh; }
  .card { padding:24px 28px; border-radius:16px; background:linear-gradient(135deg, rgba(37,99,235,.22), rgba(124,58,237,.22)); border:1px solid rgba(255,255,255,.14); text-align:center; max-width:340px; }
  button { margin-top:14px; padding:10px 18px; border:0; border-radius:999px; background:#2563eb; color:white; font-weight:600; cursor:pointer; }
</style>
</head>
<body>
  <div class="card">
    <h2 style="margin:0 0 8px">AGS Live Sandbox</h2>
    <p style="margin:0;color:#cbd5e1;font-size:14px">Generated HTML, CSS & JS runs isolated from the host app.</p>
    <button id="btn">Test Interaction (0)</button>
  </div>
  <script>
    let count = 0;
    document.getElementById('btn').addEventListener('click', (e) => {
      count++;
      e.target.textContent = 'Test Interaction (' + count + ')';
    });
  </script>
</body>
</html>`;

function extractCodeFromMarkdown(markdown: string): string | null {
  const htmlMatch = markdown.match(/```html\s*\n([\s\S]*?)```/i);
  if (htmlMatch?.[1]) return htmlMatch[1].trim();

  const cssMatch = markdown.match(/```css\s*\n([\s\S]*?)```/i);
  const jsMatch = markdown.match(/```(?:javascript|js)\s*\n([\s\S]*?)```/i);
  if (cssMatch || jsMatch) {
    return `<!doctype html><html><head><style>${cssMatch?.[1] || ''}</style></head><body><div id="app"></div><script>${jsMatch?.[1] || ''}</script></body></html>`;
  }
  return null;
}

function buildSandboxedSrcDoc(rawHtml: string): string {
  // Strict CSP blocks network calls, parent frame access, and external scripts inside the sandboxed iframe
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:;">`;
  if (/<head[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<head([^>]*)>/i, `<head$1>${cspMeta}`);
  }
  return `<!doctype html><html><head>${cspMeta}</head><body>${rawHtml}</body></html>`;
}

export function CodingLab({
  isStreaming,
  outputText,
  error,
  requiresSignIn,
  onRunCoding,
  onStopStreaming,
  onClearError,
  onRequestSignIn,
}: CodingLabProps) {
  const [mode, setMode] = useState<CodingMode>('Website Generator');
  const [prompt, setPrompt] = useState('');
  const [viewMode, setViewMode] = useState<'split' | 'preview' | 'code'>('split');
  const [sandboxHtml, setSandboxHtml] = useState(DEFAULT_SANDBOX_DEMO);
  const [copied, setCopied] = useState(false);

  const selectedConfig = CODING_MODES.find((m) => m.id === mode) || CODING_MODES[0];

  useEffect(() => {
    if (!outputText || isStreaming) return;
    const extracted = extractCodeFromMarkdown(outputText);
    if (extracted) {
      setSandboxHtml(extracted);
    }
  }, [outputText, isStreaming]);

  const safeSrcDoc = useMemo(() => buildSandboxedSrcDoc(sandboxHtml), [sandboxHtml]);

  const handleRun = async () => {
    if (!prompt.trim() || isStreaming) return;
    await onRunCoding(prompt.trim(), {
      language: selectedConfig.lang,
      codingTask: mode,
    });
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                AI Coding Lab & Safe Sandbox
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                HTML, CSS, JavaScript, Python, Debugger, Explainer & Website Generator with isolated preview execution.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium self-start sm:self-center">
            <ShieldCheck className="w-3.5 h-3.5" />
            Sandboxed CSP Preview
          </div>
        </div>

        {/* Mode Pills */}
        <div className="flex flex-wrap gap-2">
          {CODING_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold border transition-colors ${
                mode === m.id
                  ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 text-slate-600 dark:text-slate-300'
              }`}
            >
              {m.id}
            </button>
          ))}
        </div>

        {requiresSignIn && (
          <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              Preview mode: You can test the live HTML/CSS/JS sandbox right now, or sign in with Google to generate new code with AI.
            </p>
            <button
              type="button"
              onClick={() => void onRequestSignIn()}
              className="min-h-[40px] px-4 rounded-full text-xs font-semibold text-white ios-liquid-glass-primary shrink-0"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {/* Prompt Bar */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={`Describe your ${mode} task or paste code to debug/explain...`}
              aria-label="Coding prompt"
              className="flex-1 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            />
            <div className="flex sm:flex-col justify-end gap-2 shrink-0">
              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  className="min-h-[44px] px-5 rounded-full ios-liquid-glass-danger text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!prompt.trim()}
                  onClick={() => void handleRun()}
                  className="min-h-[44px] px-5 rounded-full ios-liquid-glass-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Run {mode.split(' ')[0]}
                </button>
              )}
            </div>
          </div>

          {error && (
            <div role="alert" className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-200 text-xs flex items-center justify-between">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </span>
              <button type="button" onClick={onClearError} className="underline">
                Dismiss
              </button>
            </div>
          )}
        </div>

        {/* Workspace Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'split', label: 'Split View' },
                { id: 'preview', label: 'Live Preview' },
                { id: 'code', label: 'AI Output & Code' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewMode(v.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === v.id ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(outputText || sandboxHtml);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="min-h-[34px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Code'}
            </button>
            <button
              type="button"
              onClick={() => exportTextFile(`ags-lab-${Date.now()}.html`, sandboxHtml)}
              className="min-h-[34px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export HTML
            </button>
          </div>
        </div>

        {/* Split Output & Sandboxed Iframe */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {viewMode !== 'preview' && (
            <div
              className={`${
                viewMode === 'split' ? 'lg:col-span-6' : 'lg:col-span-12'
              } rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-4 space-y-4 min-h-[420px] flex flex-col`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800 pb-2">
                <Terminal className="w-4 h-4 text-blue-500" />
                {outputText ? 'AI Generated Code & Explanation' : 'Sandbox HTML Source Editor'}
              </div>

              {outputText ? (
                <div className="flex-1 overflow-y-auto max-h-[460px]">
                  <MarkdownRenderer content={outputText} />
                </div>
              ) : (
                <textarea
                  value={sandboxHtml}
                  onChange={(e) => setSandboxHtml(e.target.value)}
                  spellCheck={false}
                  aria-label="Editable HTML sandbox source"
                  className="flex-1 w-full min-h-[340px] p-3 rounded-xl font-mono text-xs bg-slate-950 text-emerald-300 border border-slate-800 focus:outline-none focus:border-blue-500"
                />
              )}
            </div>
          )}

          {viewMode !== 'code' && (
            <div
              className={`${
                viewMode === 'split' ? 'lg:col-span-6' : 'lg:col-span-12'
              } rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-4 flex flex-col min-h-[420px]`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800 pb-2 mb-3">
                <span className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-emerald-500" />
                  Live Sandboxed Preview
                </span>
                <span className="text-[11px] font-mono text-slate-400">sandbox=&quot;allow-scripts&quot;</span>
              </div>

              <iframe
                title="Sandboxed Code Preview"
                sandbox="allow-scripts"
                srcDoc={safeSrcDoc}
                className="flex-1 w-full min-h-[360px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
