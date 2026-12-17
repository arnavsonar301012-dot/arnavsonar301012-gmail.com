import {
  AlertCircle,
  Code2,
  Cpu,
  Globe,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquare,
  Mic,
  ShieldCheck,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { useState } from 'react';
import type { ProviderStatus } from '../shared/models';
import { BrandMark } from './BrandMark';

interface SignInScreenProps {
  providers: ProviderStatus[];
  loadingAuth: boolean;
  authError: string | null;
  onSignIn: () => Promise<void>;
  onDismissError: () => void;
}

const PREVIEW_MODULES = [
  {
    id: 'chat',
    label: 'AI Chat & Vision',
    icon: MessageSquare,
    summary: 'Real-time SSE streaming with multimodal image understanding, voice dictation, and Firestore thread memory.',
    samplePrompt: 'Analyze this architecture diagram and highlight potential scaling bottlenecks.',
  },
  {
    id: 'coding',
    label: 'Coding Assistant',
    icon: Code2,
    summary: 'Generate, debug, refactor, and audit code across TypeScript, Python, Rust, and SQL with copyable code blocks.',
    samplePrompt: 'Refactor this Express middleware to validate JWT claims and enforce per-user rate limits.',
  },
  {
    id: 'youtube',
    label: 'YouTube SEO',
    icon: Youtube,
    summary: 'Produce high-CTR titles, search-optimized descriptions, keyword tags, 15s hooks, and thumbnail concepts.',
    samplePrompt: 'Create a full YouTube SEO package for a 12-minute deep dive on local-first web apps.',
  },
  {
    id: 'story',
    label: 'Story Generator',
    icon: Sparkles,
    summary: 'Craft genre-tuned fiction with adjustable tone, pacing, and built-in Text-to-Speech narration.',
    samplePrompt: 'Write a tense sci-fi short story set aboard an orbital relay station during a solar storm.',
  },
  {
    id: 'translator',
    label: 'Text Translator',
    icon: Globe,
    summary: 'Context-aware translation across 12+ languages with register controls, nuance notes, and voice playback.',
    samplePrompt: 'Translate our product release notes into natural Japanese for enterprise developers.',
  },
] as const;

export function SignInScreen({
  providers,
  loadingAuth,
  authError,
  onSignIn,
  onDismissError,
}: SignInScreenProps) {
  const [activePreview, setActivePreview] = useState<string>('chat');
  const [imgFailed, setImgFailed] = useState(false);

  const selectedModule =
    PREVIEW_MODULES.find((m) => m.id === activePreview) || PREVIEW_MODULES[0];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-[#060913]/80 ags-glass sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#modules" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Modules
            </a>
            <a href="#providers" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Providers
            </a>
            <a href="#security" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Security
            </a>
            <a href="#limits" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Cost Controls
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={loadingAuth}
            className="min-h-[42px] px-5 py-2 rounded-full text-xs sm:text-sm font-semibold text-white ios-liquid-glass-primary disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loadingAuth ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-16 space-y-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Hero Column */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs sm:text-sm font-medium text-blue-600 dark:text-blue-400">
              Your Smart AI. Your Digital World.
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] text-balance max-w-2xl">
              One unified AI workspace built for real production work.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Stream responses from Google Gemini with multimodal image analysis, switch between specialized Coding, YouTube SEO, Story, and Translation studios, and keep every thread synced to Cloud Firestore.
            </p>

            {authError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-200 text-sm"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{authError}</span>
                </div>
                <button
                  type="button"
                  onClick={onDismissError}
                  className="text-xs underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onSignIn}
                disabled={loadingAuth}
                className="inline-flex items-center justify-center gap-3 min-h-[50px] px-7 py-3 rounded-full text-sm sm:text-base font-semibold text-white ios-liquid-glass-primary disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {loadingAuth ? 'Connecting to Google...' : 'Continue with Google'}
              </button>

              <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span>Firebase Auth</span>
                <span aria-hidden="true">·</span>
                <span>Cloud Firestore</span>
                <span aria-hidden="true">·</span>
                <span>Server-Side Keys</span>
              </div>
            </div>
          </div>

          {/* Right Showcase Card */}
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/85 ags-glass overflow-hidden flex flex-col">
              <div className="relative h-56 sm:h-64 w-full bg-[#060913] overflow-hidden">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/ags_prism_backdrop_1797455930814.jpg"
                    alt="AGS AI ASSISTANT architectural glass prism emblem"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#060913] via-[#0F172A] to-[#1E1B4B]">
                    <Layers className="w-14 h-14 text-blue-400/80" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/30 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5">
                  <div className="text-xs text-blue-300 font-medium">Interactive Workspace Preview</div>
                  <div className="text-base font-display font-semibold text-white mt-0.5">
                    {selectedModule.label}
                  </div>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Workspace modules">
                  {PREVIEW_MODULES.map((mod) => {
                    const active = mod.id === activePreview;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActivePreview(mod.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {mod.label}
                      </button>
                    );
                  })}
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedModule.summary}
                </p>

                <div className="rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3.5 text-xs text-slate-600 dark:text-slate-300">
                  <div className="text-slate-400 dark:text-slate-500 mb-1">Example prompt</div>
                  <div>{selectedModule.samplePrompt}</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section id="modules" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Integrated Capabilities
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Every workflow connects to real streaming APIs and persistent Firestore storage.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-[#0B1120]/75 ags-glass p-6 space-y-3">
              <ImageIcon className="w-5 h-5 text-blue-500" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Multimodal Vision & Voice
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Upload screenshots, diagrams, or documents for Gemini vision analysis, dictate prompts via microphone, and listen back with adjustable Text-to-Speech.
              </p>
            </div>

            <div id="security" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-[#0B1120]/75 ags-glass p-6 space-y-3">
              <ShieldCheck className="w-5 h-5 text-indigo-500" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Verified Auth & Rules
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Backend endpoints verify Firebase ID tokens before routing requests. Firestore security rules isolate every user profile, thread, and usage log by owner UID.
              </p>
            </div>

            <div id="limits" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-[#0B1120]/75 ags-glass p-6 space-y-3">
              <Mic className="w-5 h-5 text-violet-500" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Usage Limits & Cost Controls
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Server-side rate limiting and configurable daily token caps prevent runaway spend, with live per-module consumption tracked in Firestore.
              </p>
            </div>
          </div>
        </section>

        {/* Modular Provider Matrix */}
        <section id="providers" className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Modular AI Provider Router
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {providers.map((provider) => (
              <div
                key={provider.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-[#0B1120]/70 ags-glass p-5 flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-blue-500" />
                    <span className="font-medium text-sm text-slate-900 dark:text-white">
                      {provider.name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {provider.configured
                      ? provider.primary
                        ? 'Primary AI provider active and ready for streaming.'
                        : 'Optional adapter enabled and ready.'
                      : provider.reason}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 inline-flex items-center gap-1 ${
                    provider.configured
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {!provider.configured && <Lock className="w-3.5 h-3.5" />}
                  {provider.primary
                    ? provider.configured
                      ? 'Primary · Ready'
                      : 'Unconfigured'
                    : provider.configured
                    ? 'Optional · Ready'
                    : 'Optional · Disabled'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-6 px-4 sm:px-8 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>AGS AI ASSISTANT · Your Smart AI. Your Digital World.</span>
          <span>Secured with Firebase Auth & Server-Side Model Routing</span>
        </div>
      </footer>
    </div>
  );
}
