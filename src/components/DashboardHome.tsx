import {
  ArrowRight,
  BookOpen,
  Code2,
  Cpu,
  FileText,
  Globe,
  MessageSquare,
  Palette,
  Search,
  Sparkles,
  Wrench,
  Youtube,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ModelWithStatus, ProviderStatus } from '../shared/models';
import { t } from '../shared/i18n';
import type { UiLanguage } from '../shared/validation';
import type { ConversationRecord, UserProfileRecord } from '../lib/firestoreService';
import { BrandMark } from './BrandMark';
import type { WorkspaceTab } from './DashboardShell';

interface DashboardHomeProps {
  profile: UserProfileRecord | null;
  uiLanguage: UiLanguage;
  conversations: ConversationRecord[];
  models: ModelWithStatus[];
  providers: ProviderStatus[];
  selectedModelId: string;
  onSelectTab: (tab: WorkspaceTab) => void;
  onQuickSearchSubmit: (prompt: string) => void;
  onSelectConversation: (conv: ConversationRecord) => void;
  onNewChat: () => void;
}

export function DashboardHome({
  profile,
  uiLanguage,
  conversations,
  models,
  providers,
  selectedModelId,
  onSelectTab,
  onQuickSearchSubmit,
  onSelectConversation,
  onNewChat,
}: DashboardHomeProps) {
  const [searchPrompt, setSearchPrompt] = useState('');
  const activeModel = models.find((m) => m.id === selectedModelId) || models[0];
  const geminiProvider = providers.find((p) => p.id === 'gemini');
  const optionalOnline = providers.filter((p) => p.id !== 'gemini' && p.configured).length;

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchPrompt.trim();
    if (!q) return;
    setSearchPrompt('');
    onQuickSearchSubmit(q);
  };

  const FEATURED_TOOLS: Array<{
    id: WorkspaceTab;
    title: string;
    desc: string;
    icon: typeof Palette;
    accent: string;
  }> = [
    {
      id: 'creative',
      title: t(uiLanguage, 'navCreative'),
      desc: 'AI image generation, photo editing, background removal, logo & thumbnail maker.',
      icon: Palette,
      accent: 'from-violet-600/20 to-indigo-600/10 text-violet-500',
    },
    {
      id: 'coding',
      title: t(uiLanguage, 'navCoding'),
      desc: 'HTML/CSS/JS, Python, debugger, explainer & sandboxed live website preview.',
      icon: Code2,
      accent: 'from-blue-600/20 to-cyan-600/10 text-blue-500',
    },
    {
      id: 'youtube-seo',
      title: t(uiLanguage, 'navYoutube'),
      desc: 'CTR titles, SEO descriptions, hashtags, tags, Shorts ideas & Hindi scripts.',
      icon: Youtube,
      accent: 'from-rose-600/20 to-orange-600/10 text-rose-500',
    },
    {
      id: 'study',
      title: t(uiLanguage, 'navStudy'),
      desc: 'Maths, Science, PDF study chat, notes, quizzes & step-by-step homework help.',
      icon: BookOpen,
      accent: 'from-emerald-600/20 to-teal-600/10 text-emerald-500',
    },
    {
      id: 'translator',
      title: t(uiLanguage, 'navTranslator'),
      desc: 'English, Hindi & Marathi instant translation with auto-detect and voice.',
      icon: Globe,
      accent: 'from-sky-600/20 to-indigo-600/10 text-sky-500',
    },
    {
      id: 'smart-tools',
      title: t(uiLanguage, 'navSmartTools'),
      desc: 'QR generator, scientific calculator, unit converter, summarizer & PDF notes.',
      icon: Wrench,
      accent: 'from-amber-600/20 to-yellow-600/10 text-amber-500',
    },
  ];

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Hero Welcome & AI Search Bar */}
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/85 ags-glass p-5 sm:p-8 space-y-5 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <BrandMark size="lg" />
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white pt-1">
                {t(uiLanguage, 'welcomeGreeting')}, {profile?.displayName?.split(' ')[0] || 'Creator'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {t(uiLanguage, 'tagline')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <div className="px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 text-xs">
                <div className="text-slate-400 text-[11px]">Active Model</div>
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-blue-500" />
                  {activeModel?.name}
                </div>
              </div>
              <div className="px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 text-xs">
                <div className="text-slate-400 text-[11px]">Primary AI Engine</div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {geminiProvider?.configured
                    ? optionalOnline > 0
                      ? `Gemini + ${optionalOnline} Optional`
                      : 'Google Gemini · Ready'
                    : 'Gemini Key Needed'}
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchPrompt}
                onChange={(e) => setSearchPrompt(e.target.value)}
                placeholder={t(uiLanguage, 'aiSearchPlaceholder')}
                aria-label="AI search bar"
                className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/90 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={!searchPrompt.trim()}
              className="min-h-[48px] px-6 rounded-2xl text-sm font-semibold text-white ios-liquid-glass-primary inline-flex items-center justify-center gap-2 shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              {t(uiLanguage, 'askAi')}
            </button>
          </form>

          {/* Quick Actions */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t(uiLanguage, 'quickActions')}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={onNewChat}
                className="p-3 rounded-2xl ios-liquid-glass-surface text-left flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100"
              >
                <MessageSquare className="w-4 h-4 text-blue-500 shrink-0" />
                <span className="truncate">{t(uiLanguage, 'newChat')}</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('chat')}
                className="p-3 rounded-2xl ios-liquid-glass-surface text-left flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100"
              >
                <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="truncate">PDF & Vision Chat</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('coding')}
                className="p-3 rounded-2xl ios-liquid-glass-surface text-left flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100"
              >
                <Code2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="truncate">Live Code Lab</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('creative')}
                className="p-3 rounded-2xl ios-liquid-glass-surface text-left flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100"
              >
                <Palette className="w-4 h-4 text-violet-500 shrink-0" />
                <span className="truncate">Create Visuals</span>
              </button>
            </div>
          </div>
        </section>

        {/* Featured AI Tools */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t(uiLanguage, 'featuredTools')}
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('tools')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 hover:underline"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURED_TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectTab(tool.id)}
                  className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass hover:border-blue-500/50 transition-all group space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${tool.accent} flex items-center justify-center`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                  </div>
                  <div className="font-display font-semibold text-base text-slate-900 dark:text-white">
                    {tool.title}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {tool.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Conversations */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t(uiLanguage, 'recentConversations')}
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('history')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              {t(uiLanguage, 'navHistory')}
            </button>
          </div>

          {conversations.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No saved conversations yet. Start a prompt above to create your first AI thread.
              </p>
              <button
                type="button"
                onClick={onNewChat}
                className="min-h-[40px] px-4 rounded-full text-xs font-semibold text-white ios-liquid-glass-primary"
              >
                {t(uiLanguage, 'newChat')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {conversations.slice(0, 6).map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv)}
                  className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 bg-slate-50/70 dark:bg-slate-900/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {conv.title}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0 capitalize">
                      {conv.module}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1">
                    {conv.lastMessagePreview || `${conv.messageCount} messages`}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
