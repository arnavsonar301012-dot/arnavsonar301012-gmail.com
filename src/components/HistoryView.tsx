import { Download, FolderClock, MessageSquare, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  exportConversationAsJson,
  exportConversationAsMarkdown,
  exportConversationAsText,
  exportTextAsPdf,
} from '../lib/exportUtils';
import { fetchConversationMessages, type ConversationRecord } from '../lib/firestoreService';
import { t } from '../shared/i18n';
import type { UiLanguage } from '../shared/validation';

interface HistoryViewProps {
  uiLanguage: UiLanguage;
  userId: string | null;
  conversations: ConversationRecord[];
  onSelectConversation: (conv: ConversationRecord) => void;
  onDeleteConversation: (id: string) => Promise<void>;
  deletingConversationIds?: string[];
  onNewChat: () => void;
}

const MODULE_FILTERS = ['all', 'chat', 'creative', 'coding', 'youtube-seo', 'study', 'story', 'translator', 'summarizer'];

export function HistoryView({
  uiLanguage,
  userId,
  conversations,
  onSelectConversation,
  onDeleteConversation,
  deletingConversationIds = [],
  onNewChat,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const filtered = conversations.filter((c) => {
    const matchesModule = moduleFilter === 'all' || c.module === moduleFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.lastMessagePreview.toLowerCase().includes(q);
    return matchesModule && matchesSearch;
  });

  const handleExport = async (
    conv: ConversationRecord,
    format: 'txt' | 'md' | 'json' | 'pdf'
  ) => {
    if (!userId) return;
    setExportError(null);
    setExportingId(`${conv.id}-${format}`);
    try {
      const msgs = await fetchConversationMessages(userId, conv.id);
      if (format === 'txt') exportConversationAsText(conv.title, msgs);
      else if (format === 'md') exportConversationAsMarkdown(conv.title, msgs);
      else if (format === 'json') exportConversationAsJson(conv, msgs);
      else {
        const body = msgs
          .map((m) => `[${m.role === 'user' ? 'YOU' : `AGS AI (${m.model})`}]\n${m.content}`)
          .join('\n\n----------------------------------------\n\n');
        exportTextAsPdf(`${conv.title.slice(0, 40) || 'conversation'}.pdf`, conv.title, body);
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to export conversation.');
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {t(uiLanguage, 'navHistory')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Search, resume, or export any saved AI conversation across TXT, Markdown, JSON, or PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={onNewChat}
            className="min-h-[42px] px-5 rounded-full text-sm font-semibold text-white ios-liquid-glass-primary self-start sm:self-center"
          >
            {t(uiLanguage, 'newChat')}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(uiLanguage, 'searchHistory')}
              aria-label={t(uiLanguage, 'searchHistory')}
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            aria-label="Filter history by module"
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 capitalize"
          >
            {MODULE_FILTERS.map((m) => (
              <option key={m} value={m}>
                {m === 'all' ? 'All Modules' : m}
              </option>
            ))}
          </select>
        </div>

        {exportError && (
          <div role="alert" className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-200 text-xs">
            {exportError}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-10 text-center space-y-3">
            <FolderClock className="w-10 h-10 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {searchQuery || moduleFilter !== 'all'
                ? 'No conversations match your filter.'
                : 'Your conversation history is empty.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((conv) => (
              <div
                key={conv.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation(conv)}
                  className="text-left flex-1 min-w-0 space-y-1"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <MessageSquare className="w-4 h-4 text-blue-500 shrink-0" />
                    <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {conv.title}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-300 capitalize">
                      {conv.module}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {conv.messageCount} msgs · {conv.model}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {conv.lastMessagePreview || 'Open conversation thread'}
                  </p>
                </button>

                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  {(['txt', 'md', 'pdf'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      disabled={!userId || exportingId !== null}
                      onClick={() => void handleExport(conv, fmt)}
                      className="min-h-[34px] px-2.5 rounded-lg ios-liquid-glass-surface text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <Download className="w-3 h-3" />
                      {fmt}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={deletingConversationIds.includes(conv.id)}
                    onClick={() => void onDeleteConversation(conv.id)}
                    aria-label={`Delete conversation ${conv.title}`}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-rose-500/20 text-rose-500 hover:bg-rose-500/15 disabled:opacity-40 disabled:cursor-wait"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
