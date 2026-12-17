import { Check, Cpu, Globe, Lock, Moon, ShieldCheck, Smartphone, Sun, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import type { ModelWithStatus, ProviderStatus } from '../shared/models';
import { t, UI_LANGUAGES } from '../shared/i18n';
import { summarizeUsageRecords } from '../shared/usage';
import { BLUEPRINT_LIMITS, getUtcDateKey, type UiLanguage } from '../shared/validation';
import type {
  UsageLogRecord,
  UserProfileRecord,
  UserSettingsRecord,
} from '../lib/firestoreService';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsAndProfileProps {
  profile: UserProfileRecord | null;
  settings: UserSettingsRecord;
  models: ModelWithStatus[];
  providers: ProviderStatus[];
  usageRecords: UsageLogRecord[];
  loadingUsage: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  onUpdateSettings: (
    patch: Partial<Omit<UserSettingsRecord, 'userId' | 'updatedAtMs'>>
  ) => Promise<void>;
  onSignOut: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onOpenAdmin: () => void;
}

export function SettingsAndProfile({
  profile,
  settings,
  models,
  providers,
  usageRecords,
  loadingUsage,
  isSignedIn,
  isAdmin,
  onUpdateSettings,
  onSignOut,
  onSignIn,
  onOpenAdmin,
}: SettingsAndProfileProps) {
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const lang = settings.uiLanguage || 'en';
  const summary = summarizeUsageRecords(usageRecords, getUtcDateKey());
  const pctUsed = Math.min(
    100,
    Math.round((summary.todayTokens / Math.max(1, settings.dailyTokenLimit)) * 100)
  );

  const handleSavePatch = async (
    patch: Partial<Omit<UserSettingsRecord, 'userId' | 'updatedAtMs'>>
  ) => {
    setSaving(true);
    try {
      await onUpdateSettings(patch);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {t(lang, 'navProfile')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Manage your language (English, Hindi, Marathi), appearance, default AI model, voice settings, and usage limits.
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4" />
              {t(lang, 'settingsSaved')}
            </span>
          )}
        </div>

        {/* Profile Card */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {profile?.photoURL && !avatarError ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <UserIcon className="w-6 h-6" />
              </div>
            )}

            <div className="min-w-0">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white truncate">
                {profile?.displayName || 'Preview Guest'}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                {profile?.email || 'Not signed in with Google'}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                <span>Tier: {profile?.plan === 'pro' ? 'Pro' : 'Free'}</span>
                <span aria-hidden="true">·</span>
                <span>{isSignedIn ? 'Firestore Sync Active' : 'Local Preview'}</span>
                {isAdmin && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-blue-500 font-semibold">Verified Admin</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="min-h-[42px] px-4 py-2 rounded-full ios-liquid-glass-primary text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                {t(lang, 'navAdmin')}
              </button>
            )}
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[42px] px-5 py-2 rounded-full ios-liquid-glass-surface text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0"
              >
                {t(lang, 'signOut')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="min-h-[42px] px-5 py-2 rounded-full text-sm font-semibold text-white ios-liquid-glass-primary whitespace-nowrap shrink-0"
              >
                {t(lang, 'signInGoogle')}
              </button>
            )}
          </div>
        </section>

        {/* Usage & Cost Controls */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Usage &amp; Cost Controls
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily token limit enforced server-side on every AI request.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {summary.todayTokens.toLocaleString()} / {settings.dailyTokenLimit.toLocaleString()} tokens today ({pctUsed}%)
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all ${
                pctUsed > 90 ? 'bg-rose-500' : pctUsed > 70 ? 'bg-amber-500' : 'ags-gradient-primary'
              }`}
              style={{ width: `${pctUsed}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">Today Tokens</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {summary.todayTokens.toLocaleString()}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">Today Cost (Est.)</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                ${summary.todayCostUsd.toFixed(4)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Requests</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {summary.totalRequests.toLocaleString()}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80">
              <div className="text-xs text-slate-500 dark:text-slate-400">All-Time Tokens</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {summary.totalTokens.toLocaleString()}
              </div>
            </div>
          </div>

          {loadingUsage ? (
            <div className="h-20 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ) : usageRecords.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Module</th>
                    <th className="py-2 pr-3 font-medium">Model</th>
                    <th className="py-2 pr-3 font-medium text-right">Tokens</th>
                    <th className="py-2 font-medium text-right">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {usageRecords.slice(0, 8).map((row) => (
                    <tr key={row.id} className="text-slate-700 dark:text-slate-300">
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{row.dateKey}</td>
                      <td className="py-2.5 pr-3 capitalize">{row.module}</td>
                      <td className="py-2.5 pr-3">{row.model}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-right">
                        {row.totalTokens.toLocaleString()}
                      </td>
                      <td className="py-2.5 font-mono tabular-nums text-right">
                        ${row.estimatedCostUsd.toFixed(5)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No AI usage records logged yet. Your token counts and estimated costs will appear here after your first prompt.
            </p>
          )}
        </section>

        {/* Preferences */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-6 space-y-6">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Workspace Preferences
          </h3>

          {/* Multilingual Switcher: English / Hindi / Marathi */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-500" />
                {t(lang, 'languageLabel')}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t(lang, 'languageSubtitle')}
              </div>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
              {UI_LANGUAGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleSavePatch({ uiLanguage: item.id as UiLanguage })}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
                    lang === item.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {item.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Theme Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">{t(lang, 'themeLabel')}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t(lang, 'themeSubtitle')}
              </div>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
              <button
                type="button"
                onClick={() => void handleSavePatch({ theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
                  settings.theme === 'dark'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => void handleSavePatch({ theme: 'light' })}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
                  settings.theme === 'light'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
            </div>
          </div>

          {/* PWA Install Card */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
            <div className="flex items-start gap-3">
              <Smartphone className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Progressive Web App (Android &amp; Desktop)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Install AGS AI ASSISTANT to your home screen for standalone fullscreen launch and offline Smart Tools.
                </div>
              </div>
            </div>
            <PWAInstallButton uiLanguage={lang} />
          </div>

          {/* Default Model */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="default-model-select" className="text-sm font-medium text-slate-900 dark:text-white">
                Default AI Model
              </label>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Preselected model when opening new workspace threads.
              </div>
            </div>
            <select
              id="default-model-select"
              value={settings.defaultModel}
              disabled={saving}
              onChange={(e) => {
                const chosen = models.find((m) => m.id === e.target.value);
                if (chosen && chosen.configured) {
                  void handleSavePatch({
                    defaultModel: chosen.id,
                    defaultProvider: chosen.provider,
                  });
                }
              }}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id} disabled={!m.configured}>
                  {m.name}{' '}
                  {!m.configured
                    ? m.provider === 'gemini'
                      ? '(Unconfigured)'
                      : '(Optional — Disabled)'
                    : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Voice Input & TTS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">Voice Input</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Show microphone dictation button</div>
              </div>
              <input
                type="checkbox"
                checked={settings.voiceEnabled}
                onChange={(e) => void handleSavePatch({ voiceEnabled: e.target.checked })}
                className="w-5 h-5 accent-blue-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">Auto-Speak Responses</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Read replies aloud after streaming</div>
              </div>
              <input
                type="checkbox"
                checked={settings.ttsAutoSpeak}
                onChange={(e) => void handleSavePatch({ ttsAutoSpeak: e.target.checked })}
                className="w-5 h-5 accent-blue-600"
              />
            </label>
          </div>

          {/* Speech Rate & Daily Token Cap */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <label htmlFor="tts-rate-range" className="font-medium text-slate-900 dark:text-white">
                  Text-to-Speech Rate
                </label>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {settings.ttsRate.toFixed(1)}x
                </span>
              </div>
              <input
                id="tts-rate-range"
                type="range"
                min={BLUEPRINT_LIMITS.TTS_RATE_MIN}
                max={BLUEPRINT_LIMITS.TTS_RATE_MAX}
                step={0.1}
                value={settings.ttsRate}
                onChange={(e) => void handleSavePatch({ ttsRate: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-2">
                <label htmlFor="daily-limit-range" className="font-medium text-slate-900 dark:text-white">
                  Daily Token Cap
                </label>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {settings.dailyTokenLimit.toLocaleString()}
                </span>
              </div>
              <input
                id="daily-limit-range"
                type="range"
                min={10000}
                max={BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MAX}
                step={10000}
                value={settings.dailyTokenLimit}
                onChange={(e) => void handleSavePatch({ dailyTokenLimit: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>
          </div>
        </section>

        {/* Server Provider Status */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Configured AI Providers
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {providers.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
                    <Cpu className="w-4 h-4 text-blue-500" />
                    <span>{p.name}</span>
                    <span className="text-[11px] font-normal text-slate-400">
                      {p.primary ? 'Primary' : 'Optional'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {p.configured
                      ? p.primary
                        ? 'Primary AI engine active via server secret'
                        : 'Optional adapter enabled via server secret'
                      : p.reason}
                  </div>
                </div>
                {!p.configured && <Lock className="w-4 h-4 text-slate-400 shrink-0" />}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
