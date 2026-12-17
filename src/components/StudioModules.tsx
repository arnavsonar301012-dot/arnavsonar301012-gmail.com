import {
  AlertCircle,
  ArrowLeftRight,
  BookOpen,
  Check,
  Copy,
  Download,
  FileText,
  Globe,
  Mic,
  MicOff,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { exportTextAsPdf, exportTextFile } from '../lib/exportUtils';
import {
  createSpeechRecognizer,
  getBcp47Lang,
  isSpeechRecognitionSupported,
  isTextToSpeechSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../lib/speech';
import type { ModuleId } from '../shared/models';
import type { ModulePromptOptions, UiLanguage } from '../shared/validation';
import type { AttachedMedia } from './ChatWorkspace';
import { MarkdownRenderer } from './MarkdownRenderer';

export type StudioModuleType = Extract<ModuleId, 'youtube-seo' | 'study' | 'story' | 'translator'>;

interface StudioModulesProps {
  module: StudioModuleType;
  isStreaming: boolean;
  outputText: string;
  error: string | null;
  voiceEnabled: boolean;
  ttsRate: number;
  uiLanguage: UiLanguage;
  supportsPdf: boolean;
  requiresSignInForSend: boolean;
  onRunModule: (
    module: StudioModuleType,
    prompt: string,
    options: ModulePromptOptions,
    attachment?: AttachedMedia
  ) => Promise<void>;
  onStopStreaming: () => void;
  onClearError: () => void;
  onRequestSignIn: () => Promise<void>;
}

const LANGUAGES = [
  'English',
  'Hindi',
  'Marathi',
  'Spanish',
  'French',
  'German',
  'Japanese',
  'Arabic',
  'Portuguese',
  'Korean',
];

const YOUTUBE_TOOLS = [
  'Full SEO Package',
  'SEO Title Generator',
  'Description Generator',
  'Hashtag Generator',
  'Tags Generator',
  'Shorts Ideas',
  'Video Script Generator',
  'Thumbnail Prompt Generator',
];

const STUDY_MODES = [
  'Maths Explanations',
  'Science Explanations',
  'PDF Learning Assistant',
  'Notes Generator',
  'Quiz Generator',
  'Language Learning',
  'Homework Explanations',
];

export function StudioModules({
  module,
  isStreaming,
  outputText,
  error,
  voiceEnabled,
  ttsRate,
  supportsPdf,
  requiresSignInForSend,
  onRunModule,
  onStopStreaming,
  onClearError,
  onRequestSignIn,
}: StudioModulesProps) {
  // YouTube Studio state
  const [ytToolMode, setYtToolMode] = useState('Full SEO Package');
  const [ytLanguage, setYtLanguage] = useState('English');
  const [ytTopic, setYtTopic] = useState('');
  const [ytAudience, setYtAudience] = useState('Creators & tech learners');
  const [ytFormat, setYtFormat] = useState('Long-form (8–15 min)');

  // Study Assistant state
  const [studySubject, setStudySubject] = useState('Maths Explanations');
  const [studyLevel, setStudyLevel] = useState('High School / College');
  const [studyPrompt, setStudyPrompt] = useState('');
  const [studyPdf, setStudyPdf] = useState<AttachedMedia | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  // Story state
  const [storyGenre, setStoryGenre] = useState('Sci-Fi');
  const [storyTone, setStoryTone] = useState('Cinematic');
  const [storyLength, setStoryLength] = useState('Medium (~600 words)');
  const [storyPremise, setStoryPremise] = useState('');

  // Translator state
  const [sourceLang, setSourceLang] = useState('Auto-detect');
  const [targetLang, setTargetLang] = useState('Hindi');
  const [translationTone, setTranslationTone] = useState('Natural');
  const [translateText, setTranslateText] = useState('');

  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognizerRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      recognizerRef.current?.stop();
      stopSpeaking();
    };
  }, [module]);

  const activePrompt =
    module === 'youtube-seo'
      ? ytTopic
      : module === 'study'
      ? studyPrompt
      : module === 'story'
      ? storyPremise
      : translateText;

  const setActivePrompt = (val: string) => {
    if (module === 'youtube-seo') setYtTopic(val);
    else if (module === 'study') setStudyPrompt(val);
    else if (module === 'story') setStoryPremise(val);
    else setTranslateText(val);
  };

  const handlePdfSelect = (e: ChangeEvent<HTMLInputElement>) => {
    setPdfError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setPdfError('Please select a valid PDF file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPdfError('PDF file must be 10 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      if (idx === -1) return;
      setStudyPdf({
        kind: 'document',
        fileName: file.name,
        mimeType: 'application/pdf',
        base64Data: result.slice(idx + 1),
        previewUrl: result,
        sizeBytes: file.size,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleToggleVoice = () => {
    setSpeechError(null);
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setSpeechError('Voice recognition is unavailable in this browser.');
      return;
    }
    const speechLang =
      module === 'translator'
        ? getBcp47Lang(sourceLang === 'Auto-detect' ? 'English' : sourceLang)
        : module === 'youtube-seo'
        ? getBcp47Lang(ytLanguage)
        : 'en-US';
    const recognizer = createSpeechRecognizer(speechLang);
    if (!recognizer) return;
    recognizerRef.current = recognizer;
    const base = activePrompt ? `${activePrompt.trimEnd()} ` : '';
    recognizer.onresult = (event) => {
      let text = '';
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0].transcript;
      }
      setActivePrompt(base + text);
    };
    recognizer.onerror = (ev) => {
      setSpeechError(`Microphone error: ${ev.error}`);
      setListening(false);
    };
    recognizer.onend = () => setListening(false);
    try {
      recognizer.start();
      setListening(true);
    } catch {
      setSpeechError('Unable to start microphone.');
    }
  };

  const handleSubmit = async () => {
    const trimmed =
      activePrompt.trim() ||
      (module === 'study' && studyPdf
        ? `Explain the key concepts, create concise study notes, and generate practice questions from "${studyPdf.fileName}".`
        : '');
    if (!trimmed || isStreaming) return;
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
    }

    const options: ModulePromptOptions =
      module === 'youtube-seo'
        ? { ytAudience, ytFormat, ytToolMode, ytLanguage }
        : module === 'study'
        ? { studySubject, studyLevel }
        : module === 'story'
        ? { storyGenre, storyTone, storyLength }
        : { sourceLang, targetLang, translationTone };

    await onRunModule(module, trimmed, options, module === 'study' ? studyPdf || undefined : undefined);
  };

  const handleCopyOutput = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSpeakOutput = () => {
    if (!outputText) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const ttsLang =
      module === 'translator'
        ? getBcp47Lang(targetLang)
        : module === 'youtube-seo'
        ? getBcp47Lang(ytLanguage)
        : 'en-US';
    setSpeaking(true);
    speakText(outputText, ttsRate, () => setSpeaking(false), undefined, ttsLang);
  };

  const meta =
    module === 'youtube-seo'
      ? {
          title: 'YouTube Creator Studio',
          subtitle: 'Generate high-CTR titles, descriptions, hashtags, tags, Shorts ideas, scripts, thumbnail prompts, and Hindi creator content.',
          icon: Youtube,
          actionLabel: `Run ${ytToolMode}`,
          placeholder: 'Enter your video topic, main keyword, and key talking points...',
        }
      : module === 'study'
      ? {
          title: 'AI Study Assistant',
          subtitle: 'Step-by-step Maths & Science explanations, PDF study chat, notes, quizzes, language practice & homework help.',
          icon: BookOpen,
          actionLabel: `Run ${studySubject}`,
          placeholder: 'Enter a Maths equation, Science topic, homework question, or upload a PDF...',
        }
      : module === 'story'
      ? {
          title: 'Story Generator',
          subtitle: 'Compose original fiction tailored by genre, emotional tone, and target word count.',
          icon: Sparkles,
          actionLabel: 'Generate Story',
          placeholder: 'Describe your protagonist, setting, and central conflict...',
        }
      : {
          title: 'AI Translator (English · Hindi · Marathi)',
          subtitle: 'Instant automatic language detection and natural translation across English, Hindi (हिन्दी), Marathi (मराठी), and global languages.',
          icon: Globe,
          actionLabel: 'Translate Text',
          placeholder: 'Enter or dictate text in English, Hindi, Marathi, or any language...',
        };

  const Icon = meta.icon;

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                {meta.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                {meta.subtitle}
              </p>
            </div>
          </div>
        </div>

        {requiresSignInForSend && (
          <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              Sign in with Google to run live generations and save outputs to your Firestore history.
            </p>
            <button
              type="button"
              onClick={() => void onRequestSignIn()}
              className="min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold text-white ios-liquid-glass-primary whitespace-nowrap shrink-0"
            >
              Sign in with Google
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Input Panel */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-4">
            {module === 'youtube-seo' && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="yt-tool" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Creator Tool
                  </label>
                  <select
                    id="yt-tool"
                    value={ytToolMode}
                    onChange={(e) => setYtToolMode(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {YOUTUBE_TOOLS.map((tool) => (
                      <option key={tool} value={tool}>
                        {tool}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="yt-format" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      Video Format
                    </label>
                    <select
                      id="yt-format"
                      value={ytFormat}
                      onChange={(e) => setYtFormat(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="Long-form (8–15 min)">Long-form</option>
                      <option value="YouTube Shorts (<60s)">Shorts (&lt;60s)</option>
                      <option value="Deep-Dive Tutorial">Tutorial</option>
                      <option value="Product Review">Review</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="yt-lang" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      Output Language
                    </label>
                    <select
                      id="yt-lang"
                      value={ytLanguage}
                      onChange={(e) => setYtLanguage(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="English">English</option>
                      <option value="Hindi">Hindi (हिन्दी)</option>
                      <option value="Marathi">Marathi (मराठी)</option>
                      <option value="Hinglish">Hinglish (Creator Mix)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="yt-audience" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Target Audience
                  </label>
                  <input
                    id="yt-audience"
                    type="text"
                    value={ytAudience}
                    onChange={(e) => setYtAudience(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            {module === 'study' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="study-subject" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      Study Mode
                    </label>
                    <select
                      id="study-subject"
                      value={studySubject}
                      onChange={(e) => setStudySubject(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    >
                      {STUDY_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="study-level" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      Academic Level
                    </label>
                    <select
                      id="study-level"
                      value={studyLevel}
                      onChange={(e) => setStudyLevel(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="Middle School">Middle School</option>
                      <option value="High School / College">High School / College</option>
                      <option value="Competitive Exams">Competitive Exams</option>
                      <option value="University / Research">University / Research</option>
                    </select>
                  </div>
                </div>

                <div>
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={handlePdfSelect}
                    className="hidden"
                  />
                  {studyPdf ? (
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                          {studyPdf.fileName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStudyPdf(null)}
                        aria-label="Remove study PDF"
                        className="p-1 text-slate-500 hover:text-rose-500"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!supportsPdf}
                      onClick={() => pdfInputRef.current?.click()}
                      className="w-full min-h-[40px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500 disabled:opacity-40 flex items-center justify-center gap-2"
                    >
                      <FileText className="w-4 h-4" />
                      {supportsPdf ? 'Attach Study PDF (Optional)' : 'Switch to Gemini model for PDF study'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {module === 'story' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="story-genre" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Genre
                  </label>
                  <select
                    id="story-genre"
                    value={storyGenre}
                    onChange={(e) => setStoryGenre(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="Sci-Fi">Sci-Fi</option>
                    <option value="Fantasy">Fantasy</option>
                    <option value="Mystery">Mystery</option>
                    <option value="Thriller">Thriller</option>
                    <option value="Historical">Historical</option>
                    <option value="Children's Adventure">Children&apos;s</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="story-tone" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Tone
                  </label>
                  <select
                    id="story-tone"
                    value={storyTone}
                    onChange={(e) => setStoryTone(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="Cinematic">Cinematic</option>
                    <option value="Suspenseful">Suspenseful</option>
                    <option value="Warm & Uplifting">Warm</option>
                    <option value="Witty">Witty</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="story-length" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Length
                  </label>
                  <select
                    id="story-length"
                    value={storyLength}
                    onChange={(e) => setStoryLength(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="Flash (~250 words)">Flash (~250w)</option>
                    <option value="Medium (~600 words)">Medium (~600w)</option>
                    <option value="Long (~1200 words)">Long (~1200w)</option>
                  </select>
                </div>
              </div>
            )}

            {module === 'translator' && (
              <div className="space-y-3">
                {/* Quick Language Presets for English / Hindi / Marathi */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Auto → Hindi', src: 'Auto-detect', tgt: 'Hindi' },
                    { label: 'Auto → Marathi', src: 'Auto-detect', tgt: 'Marathi' },
                    { label: 'Auto → English', src: 'Auto-detect', tgt: 'English' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setSourceLang(preset.src);
                        setTargetLang(preset.tgt);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        targetLang === preset.tgt && sourceLang === preset.src
                          ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label htmlFor="source-lang" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      From
                    </label>
                    <select
                      id="source-lang"
                      value={sourceLang}
                      onChange={(e) => setSourceLang(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="Auto-detect">Auto-detect</option>
                      {LANGUAGES.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    aria-label="Swap languages"
                    onClick={() => {
                      if (sourceLang !== 'Auto-detect') {
                        const prevSource = sourceLang;
                        setSourceLang(targetLang);
                        setTargetLang(prevSource);
                      }
                    }}
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>

                  <div className="flex-1">
                    <label htmlFor="target-lang" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      To
                    </label>
                    <select
                      id="target-lang"
                      value={targetLang}
                      onChange={(e) => setTargetLang(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    >
                      {LANGUAGES.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="translate-tone" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Register / Tone
                  </label>
                  <select
                    id="translate-tone"
                    value={translationTone}
                    onChange={(e) => setTranslationTone(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="Natural">Natural &amp; Idiomatic</option>
                    <option value="Formal">Formal / Business</option>
                    <option value="Technical">Technical / Precision</option>
                    <option value="Casual">Casual &amp; Conversational</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="studio-prompt" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Prompt Input
                </label>
                {voiceEnabled && (
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg ${
                      listening
                        ? 'bg-rose-500/15 text-rose-500'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {listening ? 'Stop Mic' : 'Dictate'}
                  </button>
                )}
              </div>
              <textarea
                id="studio-prompt"
                rows={6}
                value={activePrompt}
                onChange={(e) => setActivePrompt(e.target.value)}
                placeholder={meta.placeholder}
                className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>

            {(error || speechError || pdfError) && (
              <div
                role="alert"
                className="flex items-start justify-between gap-2 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-200 text-xs"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error || speechError || pdfError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClearError();
                    setSpeechError(null);
                    setPdfError(null);
                  }}
                  className="underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-full ios-liquid-glass-danger text-white text-sm font-medium inline-flex items-center justify-center gap-2"
                >
                  <Square className="w-4 h-4 fill-current" />
                  Stop Generation
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={!activePrompt.trim() && !(module === 'study' && Boolean(studyPdf))}
                  className="w-full min-h-[44px] px-5 py-2.5 rounded-full text-white text-sm font-semibold ios-liquid-glass-primary"
                >
                  {meta.actionLabel}
                </button>
              )}
            </div>
          </div>

          {/* Output Panel */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 min-h-[380px] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {isStreaming ? 'Streaming Output...' : 'Generated Output'}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {outputText && isTextToSpeechSupported() && (
                  <button
                    type="button"
                    onClick={handleSpeakOutput}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    {speaking ? <VolumeX className="w-3.5 h-3.5 text-blue-500" /> : <Volume2 className="w-3.5 h-3.5" />}
                    {speaking ? 'Stop' : 'Listen'}
                  </button>
                )}
                {outputText && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleCopyOutput()}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => exportTextFile(`ags-${module}-${Date.now()}.txt`, outputText)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <Download className="w-3.5 h-3.5" /> TXT
                    </button>
                    <button
                      type="button"
                      onClick={() => exportTextAsPdf(`ags-${module}-${Date.now()}.pdf`, meta.title, outputText)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </button>
                  </>
                )}
              </div>
            </div>

            {outputText ? (
              <div className="flex-1 overflow-y-auto">
                <MarkdownRenderer content={outputText} />
              </div>
            ) : isStreaming ? (
              <div className="space-y-3 py-4">
                <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
                <Icon className="w-8 h-8 text-slate-400 dark:text-slate-600 mb-3" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Ready for your {meta.title.toLowerCase()} request
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                  Configure options on the left and submit your prompt. Results stream in real time and save to your conversation history.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
