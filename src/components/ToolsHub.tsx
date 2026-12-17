import {
  ArrowRight,
  BookOpen,
  Code2,
  Globe,
  Lock,
  MessageSquare,
  Palette,
  Sparkles,
  Wrench,
  Youtube,
} from 'lucide-react';
import { t, type TranslationKey } from '../shared/i18n';
import type { UiLanguage } from '../shared/validation';
import type { WorkspaceTab } from './DashboardShell';

interface ToolsHubProps {
  uiLanguage: UiLanguage;
  disabledModules: string[];
  onSelectTab: (tab: WorkspaceTab) => void;
}

const TOOL_CARDS: Array<{
  id: WorkspaceTab;
  titleKey: TranslationKey;
  subtitle: string;
  capabilities: string[];
  icon: typeof Palette;
  gradient: string;
}> = [
  {
    id: 'creative',
    titleKey: 'navCreative',
    subtitle: 'Generate, edit, and remove backgrounds from images, craft logos, thumbnails, and video scripts.',
    capabilities: ['Image Gen', 'Photo Edit', 'BG Removal', 'Logo Maker'],
    icon: Palette,
    gradient: 'from-violet-600/20 to-fuchsia-600/10 text-violet-500',
  },
  {
    id: 'coding',
    titleKey: 'navCoding',
    subtitle: 'HTML, CSS, JS, Python & Website generator with a secure sandboxed live preview frame.',
    capabilities: ['Website Gen', 'Sandboxed Preview', 'Debugger', 'Explainer'],
    icon: Code2,
    gradient: 'from-blue-600/20 to-cyan-600/10 text-blue-500',
  },
  {
    id: 'youtube-seo',
    titleKey: 'navYoutube',
    subtitle: 'CTR titles, descriptions, hashtags, tags, Shorts ideas, scripts & Hindi creator content.',
    capabilities: ['CTR Titles', 'Tags & Hashtags', 'Shorts', 'Hindi SEO'],
    icon: Youtube,
    gradient: 'from-rose-600/20 to-orange-600/10 text-rose-500',
  },
  {
    id: 'study',
    titleKey: 'navStudy',
    subtitle: 'Maths & Science tutoring, PDF study chat, notes, quiz generator, and homework breakdowns.',
    capabilities: ['Maths & Science', 'PDF Study', 'Quizzes', 'Homework'],
    icon: BookOpen,
    gradient: 'from-emerald-600/20 to-teal-600/10 text-emerald-500',
  },
  {
    id: 'translator',
    titleKey: 'navTranslator',
    subtitle: 'High-accuracy English, Hindi, Marathi & global language translator with voice dictation.',
    capabilities: ['English', 'Hindi (हिन्दी)', 'Marathi (मराठी)', 'Auto-detect'],
    icon: Globe,
    gradient: 'from-sky-600/20 to-indigo-600/10 text-sky-500',
  },
  {
    id: 'story',
    titleKey: 'navStory',
    subtitle: 'Original fiction composer with configurable genre, emotional tone, and target length.',
    capabilities: ['Sci-Fi', 'Mystery', 'Cinematic', 'Export PDF'],
    icon: Sparkles,
    gradient: 'from-indigo-600/20 to-purple-600/10 text-indigo-500',
  },
  {
    id: 'smart-tools',
    titleKey: 'navSmartTools',
    subtitle: 'QR Code generator, calculator, unit converter, text summarizer, notes & favorite prompts.',
    capabilities: ['QR Codes', 'Calculator', 'Units', 'PDF Notes'],
    icon: Wrench,
    gradient: 'from-amber-600/20 to-orange-600/10 text-amber-500',
  },
  {
    id: 'chat',
    titleKey: 'navChat',
    subtitle: 'Streaming multi-model AI assistant supporting images, PDF uploads, voice & speech.',
    capabilities: ['Streaming', 'Vision + PDF', 'Voice & TTS', 'Export'],
    icon: MessageSquare,
    gradient: 'from-blue-600/20 to-indigo-600/10 text-blue-500',
  },
];

export function ToolsHub({ uiLanguage, disabledModules, onSelectTab }: ToolsHubProps) {
  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {t(uiLanguage, 'navTools')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Launch specialized AI workspaces for visuals, coding, YouTube growth, studying, translation, and everyday utilities.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {TOOL_CARDS.map((card) => {
            const Icon = card.icon;
            const disabled = disabledModules.includes(card.id);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectTab(card.id)}
                className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass hover:border-blue-500/50 transition-all flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${card.gradient} flex items-center justify-center`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    {disabled ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-500">
                        <Lock className="w-3.5 h-3.5" /> Paused by Admin
                      </span>
                    ) : (
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                      {t(uiLanguage, card.titleKey)}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
                  {card.capabilities.map((cap) => (
                    <span
                      key={cap}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300"
                    >
                      {cap}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
