import {
  Bell,
  BookOpen,
  Code2,
  FolderClock,
  Globe,
  Home,
  LayoutGrid,
  Menu,
  MessageSquare,
  Moon,
  Palette,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
  Wrench,
  X,
  Youtube,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ModelWithStatus, ModuleId, ProviderStatus } from '../shared/models';
import { t, type TranslationKey } from '../shared/i18n';
import type { UiLanguage } from '../shared/validation';
import type { ConversationRecord, UserProfileRecord } from '../lib/firestoreService';
import { BrandMark } from './BrandMark';
import { ModelSelector } from './ModelSelector';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

export type WorkspaceTab =
  | 'home'
  | 'tools'
  | 'history'
  | 'smart-tools'
  | 'settings'
  | 'admin'
  | Exclude<ModuleId, 'summarizer'>;

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  tone: 'info' | 'warning' | 'error';
}

interface DashboardShellProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  conversations: ConversationRecord[];
  activeConversationId: string | null;
  onSelectConversation: (conv: ConversationRecord) => void;
  onNewChat: () => void;
  onDeleteConversation: (conversationId: string) => Promise<void>;
  deletingConversationIds?: string[];
  models: ModelWithStatus[];
  providers: ProviderStatus[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  uiLanguage: UiLanguage;
  profile: UserProfileRecord | null;
  isAdmin: boolean;
  notifications: NotificationItem[];
  disabledModules?: string[];
  children: ReactNode;
}

const SIDEBAR_NAV_ITEMS: Array<{
  id: WorkspaceTab;
  labelKey: TranslationKey;
  icon: typeof Home;
}> = [
  { id: 'home', labelKey: 'navHome', icon: Home },
  { id: 'chat', labelKey: 'navChat', icon: MessageSquare },
  { id: 'tools', labelKey: 'navTools', icon: LayoutGrid },
  { id: 'history', labelKey: 'navHistory', icon: FolderClock },
  { id: 'creative', labelKey: 'navCreative', icon: Palette },
  { id: 'coding', labelKey: 'navCoding', icon: Code2 },
  { id: 'youtube-seo', labelKey: 'navYoutube', icon: Youtube },
  { id: 'study', labelKey: 'navStudy', icon: BookOpen },
  { id: 'story', labelKey: 'navStory', icon: Sparkles },
  { id: 'translator', labelKey: 'navTranslator', icon: Globe },
  { id: 'smart-tools', labelKey: 'navSmartTools', icon: Wrench },
  { id: 'settings', labelKey: 'navProfile', icon: Settings },
];

export function DashboardShell({
  activeTab,
  onSelectTab,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  deletingConversationIds = [],
  models,
  providers,
  selectedModelId,
  onSelectModel,
  theme,
  onToggleTheme,
  uiLanguage,
  profile,
  isAdmin,
  notifications,
  disabledModules = [],
  children,
}: DashboardShellProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const filteredConversations = conversations.filter((c) =>
    searchQuery.trim()
      ? c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.lastMessagePreview.toLowerCase().includes(searchQuery.toLowerCase())
      : true
  );

  const navItems = isAdmin
    ? [...SIDEBAR_NAV_ITEMS, { id: 'admin' as WorkspaceTab, labelKey: 'navAdmin' as TranslationKey, icon: ShieldCheck }]
    : SIDEBAR_NAV_ITEMS;

  const activeNav = navItems.find((n) => n.id === activeTab) || navItems[0];
  const activeLabel = t(uiLanguage, activeNav.labelKey);

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 h-16 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <BrandMark compact />
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-3 space-y-2.5 shrink-0 overflow-y-auto max-h-[58%]">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            setMobileDrawerOpen(false);
          }}
          className="w-full min-h-[42px] px-4 rounded-2xl text-sm font-semibold text-white ios-liquid-glass-primary inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          {t(uiLanguage, 'newChat')}
        </button>

        <nav aria-label="AI Workspace Modules" className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isDisabledModule = disabledModules.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileDrawerOpen(false);
                }}
                className={`w-full min-h-[36px] px-3 py-1.5 rounded-xl text-[13px] font-medium flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/12 dark:bg-blue-500/15 text-blue-700 dark:text-blue-200'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t(uiLanguage, item.labelKey)}</span>
                </span>
                {isDisabledModule && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500">
                    Off
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Conversation History */}
      <div className="px-3 pt-2 pb-3 flex-1 min-h-0 flex flex-col border-t border-slate-200 dark:border-slate-800">
        <div className="relative mb-2 shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(uiLanguage, 'searchHistory')}
            aria-label={t(uiLanguage, 'searchHistory')}
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 px-2 pb-1 shrink-0">
          {t(uiLanguage, 'recentHistory')} ({filteredConversations.length})
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          {filteredConversations.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 px-2 py-3">
              {searchQuery ? 'No matching conversations.' : 'Conversations you start will be saved here.'}
            </p>
          ) : (
            filteredConversations.slice(0, 15).map((conv) => {
              const isSelected = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 transition-colors ${
                    isSelected
                      ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv);
                      setMobileDrawerOpen(false);
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="text-xs font-medium truncate">{conv.title}</div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                      {conv.module} · {conv.messageCount} msg
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={deletingConversationIds.includes(conv.id)}
                    onClick={() => void onDeleteConversation(conv.id)}
                    aria-label={`Delete conversation ${conv.title}`}
                    className="p-1.5 rounded-lg opacity-70 sm:opacity-0 group-hover:opacity-100 hover:bg-rose-500/15 hover:text-rose-500 transition-opacity shrink-0 disabled:opacity-40 disabled:cursor-wait"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Sidebar Profile Trigger */}
      <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectTab('settings');
            setMobileDrawerOpen(false);
          }}
          className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/70 flex items-center gap-3 text-left transition-colors"
        >
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {profile?.displayName || 'Preview Guest'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {isAdmin ? 'Administrator' : profile?.email || 'Settings & Usage'}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-full flex overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 flex-col border-r border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#080D1A]/90 ags-glass shrink-0">
        {SidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-80 max-w-[85vw] h-full bg-white dark:bg-[#080D1A] border-r border-slate-200 dark:border-slate-800 flex flex-col">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <OfflineIndicator uiLanguage={uiLanguage} />

        {/* Compact Top Bar (<= 56px on mobile for 15% sticky budget) */}
        <header className="relative z-30 h-14 sm:h-16 px-3 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#060913]/85 ags-glass flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 font-normal">AGS · </span>
              <span>{activeLabel}</span>
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton uiLanguage={uiLanguage} compact />

            <ModelSelector
              models={models}
              providers={providers}
              selectedModelId={selectedModelId}
              onSelectModel={onSelectModel}
            />

            {/* Notifications Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label={t(uiLanguage, 'notifications')}
                aria-expanded={notifOpen}
                className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full ios-liquid-glass-surface text-slate-700 dark:text-slate-200 shrink-0"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="dialog"
                  aria-label={t(uiLanguage, 'notifications')}
                  className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] shadow-2xl z-50 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {t(uiLanguage, 'notifications')}
                    </span>
                    <span className="text-[11px] text-slate-400">{notifications.length}</span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 p-2">
                      {t(uiLanguage, 'noNotifications')}
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-72 overflow-y-auto">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-xl border text-xs space-y-0.5 ${
                            n.tone === 'error'
                              ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-200'
                              : n.tone === 'warning'
                              ? 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="opacity-85 leading-relaxed">{n.detail}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full ios-liquid-glass-surface text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden pb-14 lg:pb-0">
          {children}
        </main>

        {/* Mobile Fixed Bottom Nav Bar: 1. Home, 2. AI Chat, 3. AI Tools, 4. History, 5. Profile */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 h-14 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#060913]/95 ags-glass grid grid-cols-5"
        >
          {(
            [
              { id: 'home', labelKey: 'navHome', icon: Home },
              { id: 'chat', labelKey: 'navChat', icon: MessageSquare },
              { id: 'tools', labelKey: 'navTools', icon: LayoutGrid },
              { id: 'history', labelKey: 'navHistory', icon: FolderClock },
              { id: 'settings', labelKey: 'navProfile', icon: UserIcon },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === item.id ||
              (item.id === 'tools' &&
                ['creative', 'coding', 'youtube-seo', 'study', 'story', 'translator', 'smart-tools'].includes(activeTab));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium transition-colors ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="truncate max-w-[70px]">{t(uiLanguage, item.labelKey)}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
