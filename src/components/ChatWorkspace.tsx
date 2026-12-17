import {
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  Download,
  FileText,
  ImagePlus,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import {
  exportConversationAsJson,
  exportConversationAsMarkdown,
  exportConversationAsText,
  exportTextAsPdf,
} from '../lib/exportUtils';
import type { MessageRecord } from '../lib/firestoreService';
import {
  createSpeechRecognizer,
  getBcp47Lang,
  isSpeechRecognitionSupported,
  isTextToSpeechSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../lib/speech';
import { t } from '../shared/i18n';
import type { UiLanguage } from '../shared/validation';
import { MarkdownRenderer } from './MarkdownRenderer';

export interface AttachedMedia {
  kind: 'image' | 'document';
  fileName: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif' | 'application/pdf';
  base64Data: string;
  previewUrl: string;
  sizeBytes: number;
}

interface ChatWorkspaceProps {
  messages: MessageRecord[];
  conversationTitle?: string;
  loadingMessages: boolean;
  isStreaming: boolean;
  streamingText: string;
  error: string | null;
  voiceEnabled: boolean;
  ttsRate: number;
  uiLanguage: UiLanguage;
  supportsVision: boolean;
  supportsPdf: boolean;
  requiresSignInForSend: boolean;
  onSend: (prompt: string, attachment?: AttachedMedia) => Promise<void>;
  onRegenerate: () => Promise<void>;
  onSaveFavoritePrompt: (prompt: string) => Promise<void>;
  onStopStreaming: () => void;
  onClearError: () => void;
  onRequestSignIn: () => Promise<void>;
  prefillPrompt?: string | null;
  onClearPrefill?: () => void;
}

const STARTER_PROMPTS = [
  {
    title: 'System Design Review',
    prompt: 'Design a resilient multi-region webhook delivery pipeline with idempotency keys and exponential backoff.',
  },
  {
    title: 'PDF & Document Q&A',
    prompt: 'Attach a PDF document or image below and ask me to summarize key clauses, extract action items, or explain formulas.',
  },
  {
    title: 'Product Strategy Brief',
    prompt: 'Create a 90-day launch roadmap for an AI-powered creator productivity platform.',
  },
  {
    title: 'Rapid Technical Breakdown',
    prompt: 'Compare Server-Sent Events vs WebSockets for streaming LLM responses at scale.',
  },
];

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

export function ChatWorkspace({
  messages,
  conversationTitle = 'AGS AI Chat',
  loadingMessages,
  isStreaming,
  streamingText,
  error,
  voiceEnabled,
  ttsRate,
  uiLanguage,
  supportsVision,
  supportsPdf,
  requiresSignInForSend,
  onSend,
  onRegenerate,
  onSaveFavoritePrompt,
  onStopStreaming,
  onClearError,
  onRequestSignIn,
  prefillPrompt,
  onClearPrefill,
}: ChatWorkspaceProps) {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<AttachedMedia | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedFavId, setSavedFavId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const recognizerRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (prefillPrompt) {
      setInput(prefillPrompt);
      onClearPrefill?.();
    }
  }, [prefillPrompt, onClearPrefill]);

  useEffect(() => {
    if (messages.length > 0 || isStreaming) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, streamingText, isStreaming]);

  useEffect(() => {
    return () => {
      recognizerRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>, expectedKind: 'image' | 'document') => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (expectedKind === 'image') {
      if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
        setFileError('Supported image formats: PNG, JPEG, WebP, or GIF.');
        return;
      }
      if (file.size > 4 * 1024 * 1024) {
        setFileError('Image must be 4 MB or smaller.');
        return;
      }
    } else {
      if (file.type !== 'application/pdf') {
        setFileError('Please select a valid PDF (.pdf) document.');
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setFileError('PDF must be 10 MB or smaller.');
        return;
      }
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        setFileError('Could not read the selected file.');
        return;
      }
      const base64Data = result.slice(commaIdx + 1);
      setAttachment({
        kind: expectedKind,
        fileName: file.name,
        mimeType: file.type as AttachedMedia['mimeType'],
        base64Data,
        previewUrl: result,
        sizeBytes: file.size,
      });
    };
    reader.onerror = () => {
      setFileError('Failed to read selected file.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleVoiceInput = () => {
    setSpeechError(null);
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setSpeechError('Voice dictation is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    const recognizer = createSpeechRecognizer(getBcp47Lang(uiLanguage));
    if (!recognizer) return;
    recognizerRef.current = recognizer;

    const baseText = input ? `${input.trimEnd()} ` : '';
    recognizer.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInput(baseText + transcript);
    };
    recognizer.onerror = (ev) => {
      setSpeechError(`Microphone error: ${ev.error}`);
      setListening(false);
    };
    recognizer.onend = () => {
      setListening(false);
    };

    try {
      recognizer.start();
      setListening(true);
    } catch {
      setSpeechError('Unable to access microphone.');
      setListening(false);
    }
  };

  const handleToggleSpeak = (id: string, text: string) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(id);
    speakText(text, ttsRate, () => setSpeakingId(null), undefined, getBcp47Lang(uiLanguage));
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveFav = async (msgId: string, text: string) => {
    try {
      await onSaveFavoritePrompt(text);
      setSavedFavId(msgId);
      setTimeout(() => setSavedFavId(null), 1800);
    } catch {
      // Surface via parent error handler if needed
    }
  };

  const handleExport = (fmt: 'txt' | 'md' | 'json' | 'pdf') => {
    setExportOpen(false);
    if (fmt === 'txt') exportConversationAsText(conversationTitle, messages);
    else if (fmt === 'md') exportConversationAsMarkdown(conversationTitle, messages);
    else if (fmt === 'json') exportConversationAsJson({ title: conversationTitle }, messages);
    else {
      const body = messages
        .map((m) => `[${m.role === 'user' ? 'YOU' : `AGS AI (${m.model})`}]\n${m.content}`)
        .join('\n\n----------------------------------------\n\n');
      exportTextAsPdf(`${conversationTitle.slice(0, 40) || 'ags-chat'}.pdf`, conversationTitle, body);
    }
  };

  const submitMessage = async () => {
    const trimmed = input.trim();
    if ((!trimmed && !attachment) || isStreaming) return;
    const promptToSend =
      trimmed ||
      (attachment?.kind === 'document'
        ? `Analyze the attached PDF "${attachment.fileName}" and provide a clear summary and key insights.`
        : 'Analyze the attached image in detail.');
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
    }
    const mediaToSend = attachment || undefined;
    setInput('');
    setAttachment(null);
    setFileError(null);
    await onSend(promptToSend, mediaToSend);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitMessage();
    }
  };

  const lastMessage = messages[messages.length - 1];

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Chat Utility Strip when conversation has messages */}
      {messages.length > 0 && (
        <div className="px-4 sm:px-6 py-2 border-b border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#080D1A]/60 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
            {conversationTitle} · {messages.length} messages
          </span>
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((p) => !p)}
              className="min-h-[32px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              {t(uiLanguage, 'exportChat')}
            </button>
            {exportOpen && (
              <div className="absolute right-0 mt-1.5 w-36 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] shadow-xl z-40 p-1">
                {(['txt', 'md', 'json', 'pdf'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleExport(fmt)}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 uppercase"
                  >
                    Export .{fmt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Message Viewport */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
        {loadingMessages ? (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="h-16 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
            <div className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          </div>
        ) : messages.length === 0 && !isStreaming ? (
          <div className="max-w-3xl mx-auto py-8 sm:py-12 space-y-8">
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white text-balance">
                Start a conversation with AGS AI ASSISTANT
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                Ask complex questions, upload an image or PDF document, or dictate prompts in English, Hindi, or Marathi.
              </p>
            </div>

            {requiresSignInForSend && (
              <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  {t(uiLanguage, 'previewNotice')}
                </p>
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold text-white ios-liquid-glass-primary whitespace-nowrap shrink-0"
                >
                  {t(uiLanguage, 'signInGoogle')}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => setInput(item.prompt)}
                  className="text-left p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-[#0B1120]/75 ags-glass hover:border-blue-500/50 transition-colors space-y-1.5"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {item.prompt}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isLastAssistant = !isUser && lastMessage?.id === msg.id && !isStreaming;
              return (
                <article
                  key={msg.id}
                  className={`rounded-2xl p-4 sm:p-5 border ${
                    isUser
                      ? 'bg-blue-600/10 dark:bg-blue-600/15 border-blue-500/25 ml-auto max-w-[92%] sm:max-w-[82%]'
                      : 'bg-white/85 dark:bg-[#0B1120]/85 ags-glass border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {isUser ? 'You' : 'AGS Assistant'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{msg.model}</span>
                      {(msg.hasImage || msg.attachmentName) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">
                            {msg.imageMimeType === 'application/pdf'
                              ? `PDF: ${msg.attachmentName || 'Document'}`
                              : msg.attachmentName || 'Image attached'}
                          </span>
                        </>
                      )}
                      {!isUser && msg.tokensUsed > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums font-mono">{msg.tokensUsed} tok</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isUser && !requiresSignInForSend && (
                        <button
                          type="button"
                          onClick={() => void handleSaveFav(msg.id, msg.content)}
                          aria-label="Save prompt to favorites"
                          title="Save prompt to favorites"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-amber-500 transition-colors"
                        >
                          {savedFavId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}

                      {!isUser && (
                        <>
                          {isLastAssistant && (
                            <button
                              type="button"
                              onClick={() => void onRegenerate()}
                              aria-label={t(uiLanguage, 'regenerate')}
                              title={t(uiLanguage, 'regenerate')}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isTextToSpeechSupported() && (
                            <button
                              type="button"
                              onClick={() => handleToggleSpeak(msg.id, msg.content)}
                              aria-label={speakingId === msg.id ? 'Stop reading aloud' : 'Read response aloud'}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                            >
                              {speakingId === msg.id ? (
                                <VolumeX className="w-4 h-4 text-blue-500" />
                              ) : (
                                <Volume2 className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            aria-label="Copy response"
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isUser ? (
                    <p className="text-sm sm:text-[15px] text-slate-900 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </p>
                  ) : (
                    <MarkdownRenderer content={msg.content} />
                  )}
                </article>
              );
            })}

            {isStreaming && (
              <article className="rounded-2xl p-4 sm:p-5 border border-blue-500/30 bg-white/85 dark:bg-[#0B1120]/85 ags-glass">
                <div className="flex items-center justify-between gap-2 mb-2 text-xs text-blue-600 dark:text-blue-400">
                  <span className="font-semibold">AGS Assistant · Streaming response...</span>
                </div>
                {streamingText ? (
                  <MarkdownRenderer content={streamingText} />
                ) : (
                  <div className="space-y-2 py-1">
                    <div className="h-3.5 w-3/4 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                    <div className="h-3.5 w-1/2 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                  </div>
                )}
              </article>
            )}
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Composer Footer */}
      <div className="border-t border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#060913]/90 ags-glass px-4 sm:px-6 py-3 sm:py-4">
        <div className="max-w-3xl mx-auto space-y-2.5">
          {(error || fileError || speechError) && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-200 text-xs sm:text-sm"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error || fileError || speechError}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClearError();
                  setFileError(null);
                  setSpeechError(null);
                }}
                aria-label="Dismiss alert"
                className="text-xs underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {attachment && (
            <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80">
              <div className="flex items-center gap-3 min-w-0">
                {attachment.kind === 'image' ? (
                  <img
                    src={attachment.previewUrl}
                    alt={attachment.fileName}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-lg bg-rose-500/15 text-rose-500 border border-rose-500/30 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                    {attachment.fileName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {attachment.kind === 'document' ? 'PDF Document · ' : 'Image · '}
                    {(attachment.sizeBytes / 1024).toFixed(1)} KB
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Remove attached file"
                className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-1.5 sm:gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-2 focus-within:border-blue-500 transition-colors">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => handleFileSelect(e, 'image')}
              className="hidden"
              aria-label="Upload image for AI understanding"
            />
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf"
              onChange={(e) => handleFileSelect(e, 'document')}
              className="hidden"
              aria-label="Upload PDF document for AI analysis"
            />

            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={!supportsVision || isStreaming}
              title={
                supportsVision
                  ? 'Attach an image for visual understanding'
                  : 'Current model does not support images'
              }
              aria-label="Attach image"
              className="min-h-[42px] min-w-[36px] sm:min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors shrink-0"
            >
              <ImagePlus className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              disabled={!supportsPdf || isStreaming}
              title={
                supportsPdf
                  ? 'Attach a PDF document (up to 10 MB)'
                  : 'Switch to a Gemini model to analyze PDF files'
              }
              aria-label="Attach PDF"
              className="min-h-[42px] min-w-[36px] sm:min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors shrink-0"
            >
              <FileText className="w-5 h-5" />
            </button>

            {voiceEnabled && (
              <button
                type="button"
                onClick={toggleVoiceInput}
                disabled={isStreaming}
                aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                className={`min-h-[42px] min-w-[36px] sm:min-w-[40px] flex items-center justify-center rounded-xl transition-colors shrink-0 ${
                  listening
                    ? 'bg-rose-500/15 text-rose-500'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            )}

            <label htmlFor="chat-prompt-input" className="sr-only">
              Message AGS AI ASSISTANT
            </label>
            <textarea
              id="chat-prompt-input"
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                listening
                  ? 'Listening... speak now'
                  : 'Message AGS AI...'
              }
              className="flex-1 min-w-0 bg-transparent resize-none py-2.5 px-1.5 sm:px-2 text-sm sm:text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none max-h-40"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                aria-label={t(uiLanguage, 'stop')}
                className="min-h-[42px] px-4 rounded-full ios-liquid-glass-danger text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                {t(uiLanguage, 'stop')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submitMessage()}
                disabled={!input.trim() && !attachment}
                aria-label={t(uiLanguage, 'send')}
                className="min-h-[42px] px-5 rounded-full text-white text-xs sm:text-sm font-semibold ios-liquid-glass-primary inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{t(uiLanguage, 'send')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
