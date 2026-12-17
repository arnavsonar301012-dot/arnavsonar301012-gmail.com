import {
  AlertCircle,
  ArrowLeftRight,
  Bookmark,
  Calculator,
  Check,
  Copy,
  Download,
  FileText,
  NotebookPen,
  Play,
  Plus,
  QrCode,
  Ruler,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { exportTextAsPdf, exportTextFile } from '../lib/exportUtils';
import type { FavoritePromptRecord, SmartNoteRecord } from '../lib/firestoreService';
import { evaluateMathExpression, UNIT_CATEGORIES, convertUnitValue, type UnitCategory } from '../shared/toolsMath';
import type { ModuleId } from '../shared/models';
import type { ModulePromptOptions } from '../shared/validation';
import { MarkdownRenderer } from './MarkdownRenderer';

type SmartSubTab = 'qr' | 'calc' | 'units' | 'summarizer' | 'notes' | 'favorites';

interface SmartToolsProps {
  userId: string | null;
  notes: SmartNoteRecord[];
  favorites: FavoritePromptRecord[];
  isStreaming: boolean;
  summaryOutput: string;
  summaryError: string | null;
  requiresSignIn: boolean;
  onRunSummarizer: (text: string, options: ModulePromptOptions) => Promise<void>;
  onStopStreaming: () => void;
  onClearError: () => void;
  onCreateNote: (title: string, content: string, category: string) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onCreateFavorite: (title: string, prompt: string, module: ModuleId) => Promise<void>;
  onDeleteFavorite: (id: string) => Promise<void>;
  onRunFavoriteInChat: (prompt: string) => void;
  onRequestSignIn: () => Promise<void>;
}

const CALC_KEYS = [
  '7', '8', '9', '/',
  '4', '5', '6', '*',
  '1', '2', '3', '-',
  '0', '.', '^', '+',
  '(', ')', 'sqrt(', 'pi',
];

export function SmartTools({
  notes,
  favorites,
  isStreaming,
  summaryOutput,
  summaryError,
  requiresSignIn,
  onRunSummarizer,
  onStopStreaming,
  onClearError,
  onCreateNote,
  onDeleteNote,
  onCreateFavorite,
  onDeleteFavorite,
  onRunFavoriteInChat,
  onRequestSignIn,
}: SmartToolsProps) {
  const [subTab, setSubTab] = useState<SmartSubTab>('qr');

  // QR Code state
  const [qrInput, setQrInput] = useState('https://ags-ai-assistant.app');
  const [qrFg, setQrFg] = useState('#0f172a');
  const [qrBg, setQrBg] = useState('#ffffff');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrError, setQrError] = useState<string | null>(null);

  // Calculator state
  const [calcExpr, setCalcExpr] = useState('(125 * 8) + sqrt(144)');
  const [calcResult, setCalcResult] = useState<string>('1012');
  const [calcError, setCalcError] = useState<string | null>(null);
  const [calcHistory, setCalcHistory] = useState<Array<{ expr: string; res: string }>>([]);

  // Unit Converter state
  const [unitCat, setUnitCat] = useState<UnitCategory>('length');
  const [fromUnit, setFromUnit] = useState('km');
  const [toUnit, setToUnit] = useState('mi');
  const [unitInput, setUnitInput] = useState('10');

  // Text Summarizer state
  const [summaryText, setSummaryText] = useState('');
  const [summaryFormat, setSummaryFormat] = useState('Executive Bullets');
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Notes state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCategory, setNoteCategory] = useState('Work');
  const [noteBody, setNoteBody] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Favorite prompt state
  const [favTitle, setFavTitle] = useState('');
  const [favPrompt, setFavPrompt] = useState('');
  const [savingFav, setSavingFav] = useState(false);

  // Generate QR code live when input or colors change
  useEffect(() => {
    let cancelled = false;
    const text = qrInput.trim();
    if (!text) {
      setQrDataUrl('');
      setQrError(null);
      return;
    }
    QRCode.toDataURL(text, {
      width: 280,
      margin: 2,
      color: { dark: qrFg, light: qrBg },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setQrError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setQrError(err instanceof Error ? err.message : 'Unable to encode QR payload.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [qrInput, qrFg, qrBg]);

  const handleEvaluateCalc = () => {
    setCalcError(null);
    try {
      const value = evaluateMathExpression(calcExpr);
      const formatted = String(value);
      setCalcResult(formatted);
      setCalcHistory((prev) => [{ expr: calcExpr, res: formatted }, ...prev.slice(0, 9)]);
    } catch (err) {
      setCalcError(err instanceof Error ? err.message : 'Invalid expression.');
    }
  };

  const handleCategoryChange = (next: UnitCategory) => {
    setUnitCat(next);
    const units = UNIT_CATEGORIES[next].units;
    setFromUnit(units[0].id);
    setToUnit(units[1]?.id || units[0].id);
  };

  const convertedUnitVal = convertUnitValue(
    unitCat,
    fromUnit,
    toUnit,
    Number.parseFloat(unitInput) || 0
  );

  const handleSaveNote = async () => {
    if (!noteTitle.trim() && !noteBody.trim()) return;
    setSavingNote(true);
    try {
      await onCreateNote(noteTitle.trim() || 'Quick Note', noteBody.trim(), noteCategory);
      setNoteTitle('');
      setNoteBody('');
    } finally {
      setSavingNote(false);
    }
  };

  const handleSaveFav = async () => {
    if (!favPrompt.trim()) return;
    setSavingFav(true);
    try {
      await onCreateFavorite(favTitle.trim() || 'Saved Prompt', favPrompt.trim(), 'chat');
      setFavTitle('');
      setFavPrompt('');
    } finally {
      setSavingFav(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Smart Tools Suite
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Offline-ready utilities &amp; AI productivity helpers: QR generator, calculator, unit converter, summarizer, notes, and saved prompts.
          </p>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'qr', label: 'QR Generator', icon: QrCode },
              { id: 'calc', label: 'Calculator', icon: Calculator },
              { id: 'units', label: 'Unit Converter', icon: Ruler },
              { id: 'summarizer', label: 'Text Summarizer', icon: Sparkles },
              { id: 'notes', label: `Notes (${notes.length})`, icon: NotebookPen },
              { id: 'favorites', label: `Favorite Prompts (${favorites.length})`, icon: Bookmark },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-2 transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 1. QR Code Generator */}
        {subTab === 'qr' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-6">
            <div className="md:col-span-7 space-y-4">
              <div>
                <label htmlFor="qr-input" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  URL, Text, Wi-Fi, or Contact Payload
                </label>
                <textarea
                  id="qr-input"
                  rows={4}
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="https://example.com or any plain text..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span>Foreground Color</span>
                  <input
                    type="color"
                    value={qrFg}
                    onChange={(e) => setQrFg(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span>Background Color</span>
                  <input
                    type="color"
                    value={qrBg}
                    onChange={(e) => setQrBg(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                </label>
              </div>
              {qrError && <p className="text-xs text-rose-500">{qrError}</p>}
            </div>

            <div className="md:col-span-5 flex flex-col items-center justify-center p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-4">
              {qrDataUrl ? (
                <>
                  <img
                    src={qrDataUrl}
                    alt="Generated QR code"
                    className="w-52 h-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2"
                  />
                  <a
                    href={qrDataUrl}
                    download="ags-qr-code.png"
                    className="min-h-[40px] px-5 rounded-full text-xs font-semibold text-white ios-liquid-glass-primary inline-flex items-center gap-2"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PNG
                  </a>
                </>
              ) : (
                <p className="text-xs text-slate-500">Enter text on the left to generate a QR code.</p>
              )}
            </div>
          </div>
        )}

        {/* 2. Scientific Calculator */}
        {subTab === 'calc' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-6">
            <div className="md:col-span-7 space-y-4">
              <div className="p-4 rounded-2xl bg-slate-950 text-white border border-slate-800 space-y-2">
                <input
                  type="text"
                  value={calcExpr}
                  onChange={(e) => setCalcExpr(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleEvaluateCalc();
                  }}
                  aria-label="Calculator expression"
                  className="w-full bg-transparent text-sm font-mono text-slate-300 focus:outline-none"
                />
                <div
                  data-testid="calc-result"
                  className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-right text-blue-400 truncate"
                >
                  {calcError ? 'Error' : calcResult}
                </div>
                {calcError && <div className="text-xs text-rose-400 text-right">{calcError}</div>}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {CALC_KEYS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCalcExpr((prev) => prev + key)}
                    className="min-h-[44px] rounded-xl ios-liquid-glass-surface text-sm font-mono font-semibold text-slate-800 dark:text-slate-100"
                  >
                    {key}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setCalcExpr('');
                    setCalcResult('0');
                    setCalcError(null);
                  }}
                  className="min-h-[44px] rounded-xl ios-liquid-glass-danger text-white text-xs font-semibold"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setCalcExpr((p) => p.slice(0, -1))}
                  className="min-h-[44px] rounded-xl ios-liquid-glass-surface text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Backspace
                </button>
                <button
                  type="button"
                  onClick={handleEvaluateCalc}
                  className="col-span-2 min-h-[44px] rounded-xl ios-liquid-glass-primary text-white text-sm font-bold"
                >
                  = Calculate
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Supports `+`, `-`, `*`, `/`, `%`, `^`, parentheses, `sqrt()`, `sin()`, `cos()`, `tan()`, `log()`, `ln()`, `pi`, `e`.
              </p>
            </div>

            <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Recent Calculations
              </div>
              {calcHistory.length === 0 ? (
                <p className="text-xs text-slate-500">Press = Calculate to save history here.</p>
              ) : (
                <div className="space-y-1.5">
                  {calcHistory.map((item, i) => (
                    <button
                      key={`${item.expr}-${i}`}
                      type="button"
                      onClick={() => {
                        setCalcExpr(item.expr);
                        setCalcResult(item.res);
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                    >
                      <div className="text-slate-400 truncate">{item.expr}</div>
                      <div className="font-bold text-slate-900 dark:text-white">= {item.res}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. Unit Converter */}
        {subTab === 'units' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-6 space-y-5 max-w-3xl">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(UNIT_CATEGORIES) as UnitCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border ${
                    unitCat === cat
                      ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:text-blue-200'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {UNIT_CATEGORIES[cat].label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-end">
              <div className="sm:col-span-5 space-y-2">
                <label htmlFor="unit-from" className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                  From Value
                </label>
                <input
                  id="unit-from"
                  type="number"
                  value={unitInput}
                  onChange={(e) => setUnitInput(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-white"
                />
                <select
                  aria-label="Source unit"
                  value={fromUnit}
                  onChange={(e) => setFromUnit(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                >
                  {UNIT_CATEGORIES[unitCat].units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-1 flex justify-center pb-1">
                <button
                  type="button"
                  aria-label="Swap units"
                  onClick={() => {
                    const prev = fromUnit;
                    setFromUnit(toUnit);
                    setToUnit(prev);
                  }}
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              <div className="sm:col-span-5 space-y-2">
                <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Converted Value
                </span>
                <div
                  data-testid="unit-result"
                  className="w-full min-h-[42px] px-3 flex items-center rounded-xl border border-blue-500/30 bg-blue-500/10 text-sm font-mono font-bold text-blue-700 dark:text-blue-200"
                >
                  {convertedUnitVal}
                </div>
                <select
                  aria-label="Target unit"
                  value={toUnit}
                  onChange={(e) => setToUnit(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                >
                  {UNIT_CATEGORIES[unitCat].units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* 4. Text Summarizer */}
        {subTab === 'summarizer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-4">
              {requiresSignIn && (
                <div className="p-3 rounded-xl border border-blue-500/30 bg-blue-500/10 flex items-center justify-between gap-2 text-xs text-blue-800 dark:text-blue-200">
                  <span>Sign in to summarize text with AI.</span>
                  <button
                    type="button"
                    onClick={() => void onRequestSignIn()}
                    className="px-3 py-1.5 rounded-full ios-liquid-glass-primary text-white font-semibold"
                  >
                    Sign in
                  </button>
                </div>
              )}

              <div>
                <label htmlFor="summary-format" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Summary Style
                </label>
                <select
                  id="summary-format"
                  value={summaryFormat}
                  onChange={(e) => setSummaryFormat(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="Executive Bullets">Executive Bullets</option>
                  <option value="One-Paragraph TL;DR">One-Paragraph TL;DR</option>
                  <option value="Study Flash Notes">Study Flash Notes</option>
                  <option value="Action Items & Decisions">Action Items &amp; Decisions</option>
                </select>
              </div>

              <textarea
                rows={7}
                value={summaryText}
                onChange={(e) => setSummaryText(e.target.value)}
                placeholder="Paste any long article, meeting transcript, or essay to distill..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              />

              {summaryError && (
                <div role="alert" className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-500 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5"><AlertCircle className="w-4 h-4" />{summaryError}</span>
                  <button type="button" onClick={onClearError} className="underline">Dismiss</button>
                </div>
              )}

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  className="w-full min-h-[42px] rounded-full ios-liquid-glass-danger text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Square className="w-3.5 h-3.5 fill-current" /> Stop
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!summaryText.trim()}
                  onClick={() => void onRunSummarizer(summaryText.trim(), { summaryFormat })}
                  className="w-full min-h-[42px] rounded-full ios-liquid-glass-primary text-white text-sm font-semibold"
                >
                  Summarize Text
                </button>
              )}
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 min-h-[340px] flex flex-col">
              <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">Summary Output</span>
                {summaryOutput && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(summaryOutput);
                        setCopiedSummary(true);
                        setTimeout(() => setCopiedSummary(false), 1800);
                      }}
                      className="min-h-[32px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium inline-flex items-center gap-1"
                    >
                      {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => exportTextFile('ags-summary.txt', summaryOutput)}
                      className="min-h-[32px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> TXT
                    </button>
                    <button
                      type="button"
                      onClick={() => exportTextAsPdf('ags-summary.pdf', 'AGS Text Summary', summaryOutput)}
                      className="min-h-[32px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </button>
                  </div>
                )}
              </div>
              {summaryOutput ? (
                <MarkdownRenderer content={summaryOutput} />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-500">
                  <FileText className="w-8 h-8 mb-2 opacity-60" />
                  <p className="text-xs">Paste text on the left and click Summarize Text.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. Persistent Notes + PDF/TXT Export */}
        {subTab === 'notes' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-3">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">Create Note</div>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title..."
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
              <select
                value={noteCategory}
                onChange={(e) => setNoteCategory(e.target.value)}
                aria-label="Note category"
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              >
                <option value="Work">Work</option>
                <option value="Study">Study</option>
                <option value="YouTube">YouTube</option>
                <option value="Personal">Personal</option>
              </select>
              <textarea
                rows={6}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write notes, scripts, or ideas..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="button"
                disabled={savingNote || (!noteTitle.trim() && !noteBody.trim())}
                onClick={() => void handleSaveNote()}
                className="w-full min-h-[42px] rounded-full ios-liquid-glass-primary text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Save Note
              </button>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {notes.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 p-8 text-center text-sm text-slate-500">
                  No saved notes yet. Create one on the left and export anytime as TXT or PDF.
                </div>
              ) : (
                notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {n.title}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-300">
                          {n.category}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => exportTextFile(`${n.title}.txt`, `${n.title}\n\n${n.content}`)}
                          className="px-2.5 py-1 rounded-lg ios-liquid-glass-surface text-[11px] font-semibold"
                        >
                          TXT
                        </button>
                        <button
                          type="button"
                          onClick={() => exportTextAsPdf(`${n.title}.pdf`, n.title, n.content)}
                          className="px-2.5 py-1 rounded-lg ios-liquid-glass-surface text-[11px] font-semibold"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteNote(n.id)}
                          aria-label={`Delete note ${n.title}`}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {n.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 6. Favorite Prompts */}
        {subTab === 'favorites' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-3">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Add Favorite Prompt
              </div>
              <input
                type="text"
                value={favTitle}
                onChange={(e) => setFavTitle(e.target.value)}
                placeholder="Prompt label (e.g. Weekly Tech Digest)"
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
              <textarea
                rows={5}
                value={favPrompt}
                onChange={(e) => setFavPrompt(e.target.value)}
                placeholder="Enter reusable AI prompt template..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="button"
                disabled={savingFav || !favPrompt.trim()}
                onClick={() => void handleSaveFav()}
                className="w-full min-h-[42px] rounded-full ios-liquid-glass-primary text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Bookmark className="w-4 h-4" /> Save Prompt
              </button>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {favorites.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 p-8 text-center text-sm text-slate-500">
                  No favorite prompts yet. Bookmark prompts from AI Chat or save templates here.
                </div>
              ) : (
                favorites.map((fav) => (
                  <div
                    key={fav.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        {fav.title}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRunFavoriteInChat(fav.prompt)}
                          className="min-h-[32px] px-3 rounded-full ios-liquid-glass-primary text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Play className="w-3 h-3 fill-current" /> Run in Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteFavorite(fav.id)}
                          aria-label={`Delete favorite prompt ${fav.title}`}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                      {fav.prompt}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
