import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import {
  fetchAdminOverview,
  updateAdminConfig,
  type AdminOverviewResponse,
} from '../lib/aiClient';
import {
  fetchAllUsageForAdmin,
  fetchAllUsersForAdmin,
  fetchErrorLogsForAdmin,
  saveGlobalAppConfigDoc,
  type FirestoreErrorLogRecord,
  type UsageLogRecord,
  type UserProfileRecord,
} from '../lib/firestoreService';
import type { ModelWithStatus, ModuleId, ProviderStatus } from '../shared/models';

interface AdminDashboardProps {
  user: User | null;
  isAdmin: boolean;
  onConfigUpdated: () => Promise<void>;
}

const MANAGEABLE_MODULES: Array<{ id: ModuleId; label: string }> = [
  { id: 'chat', label: 'AI Chat & Vision' },
  { id: 'creative', label: 'Creative Studio' },
  { id: 'coding', label: 'AI Coding Lab' },
  { id: 'youtube-seo', label: 'YouTube Studio' },
  { id: 'study', label: 'Study Assistant' },
  { id: 'story', label: 'Story Generator' },
  { id: 'translator', label: 'AI Translator' },
  { id: 'summarizer', label: 'Text Summarizer' },
];

export function AdminDashboard({
  user,
  isAdmin,
  onConfigUpdated,
}: AdminDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [usersList, setUsersList] = useState<UserProfileRecord[]>([]);
  const [usageList, setUsageList] = useState<UsageLogRecord[]>([]);
  const [firestoreErrors, setFirestoreErrors] = useState<FirestoreErrorLogRecord[]>([]);

  const [disabledModules, setDisabledModules] = useState<string[]>([]);
  const [disabledModels, setDisabledModels] = useState<string[]>([]);
  const [globalCap, setGlobalCap] = useState<number>(100000);

  const loadData = useCallback(async () => {
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [serverOverview, users, usage, fsErrors] = await Promise.all([
        fetchAdminOverview(user),
        fetchAllUsersForAdmin().catch(() => []),
        fetchAllUsageForAdmin().catch(() => []),
        fetchErrorLogsForAdmin().catch(() => []),
      ]);
      setOverview(serverOverview);
      setUsersList(users);
      setUsageList(usage);
      setFirestoreErrors(fsErrors);
      setDisabledModules(serverOverview.telemetry.config.disabledModules || []);
      setDisabledModels(serverOverview.telemetry.config.disabledModels || []);
      setGlobalCap(serverOverview.telemetry.config.globalDailyTokenCap || 100000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin telemetry.');
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveConfig = async () => {
    if (!user || !isAdmin) return;
    setSavingConfig(true);
    setError(null);
    setSaveNotice(null);
    try {
      await Promise.all([
        updateAdminConfig(user, {
          disabledModules,
          disabledModels,
          globalDailyTokenCap: globalCap,
        }),
        saveGlobalAppConfigDoc({
          disabledModules,
          disabledModels,
          globalDailyTokenCap: globalCap,
          updatedBy: user.email || user.uid,
        }),
      ]);
      await onConfigUpdated();
      await loadData();
      setSaveNotice('Platform controls updated and synced across backend & Firestore.');
      setTimeout(() => setSaveNotice(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save admin configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  if (!user || !isAdmin) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Administrator Access Required
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            This dashboard is restricted to verified workspace administrators. Standard user accounts cannot access system controls or view global telemetry.
          </p>
        </div>
      </div>
    );
  }

  const providers: ProviderStatus[] = overview?.providers || [];
  const models: ModelWithStatus[] = overview?.models || [];
  const totalAllTimeTokens = usageList.reduce((acc, r) => acc + r.totalTokens, 0);
  const totalAllTimeCost = usageList.reduce((acc, r) => acc + r.estimatedCostUsd, 0);

  const toggleItem = (list: string[], id: string, setter: (next: string[]) => void) => {
    if (list.includes(id)) setter(list.filter((x) => x !== id));
    else setter([...list, id]);
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Administrator Control Center
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Monitor users, AI requests, token spend, provider keys, feature availability, and error logs.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData()}
            className="min-h-[40px] px-4 rounded-full ios-liquid-glass-surface text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 self-start sm:self-center"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Telemetry
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-200 text-xs">
            {error}
          </div>
        )}
        {saveNotice && (
          <div role="status" className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {saveNotice}
          </div>
        )}

        {/* KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-500" /> Registered Users
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
              {usersList.length}
            </div>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-500" /> AI Requests Today
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
              {overview?.telemetry.todayRequests ?? 0}
            </div>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass">
            <div className="text-xs text-slate-500">Tokens Today / All-Time</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
              {(overview?.telemetry.todayTokens ?? 0).toLocaleString()} / {totalAllTimeTokens.toLocaleString()}
            </div>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass">
            <div className="text-xs text-slate-500">Est. Cost (Today / Logged)</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
              ${(overview?.telemetry.todayCostUsd ?? 0).toFixed(4)} / ${totalAllTimeCost.toFixed(4)}
            </div>
          </div>
        </div>

        {/* Provider Status */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-blue-500" /> Provider Configuration Status
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {providers.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>{p.name}</span>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      {p.primary ? 'Primary' : 'Optional'}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-400">{p.envVar}</div>
                </div>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                    p.configured
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                      : p.optional
                      ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {p.configured ? 'Active' : p.optional ? 'Optional · Disabled' : 'Missing Key'}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Feature & Model Controls */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-500" /> Feature, Model &amp; Limit Management
            </h3>
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => void handleSaveConfig()}
              className="min-h-[40px] px-5 rounded-full text-xs font-semibold text-white ios-liquid-glass-primary self-start sm:self-center"
            >
              {savingConfig ? 'Saving...' : 'Save Platform Controls'}
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
              <span>Global Daily Token Cap (per user)</span>
              <span className="font-mono">{globalCap.toLocaleString()} tokens/day</span>
            </div>
            <input
              type="range"
              min={5000}
              max={500000}
              step={5000}
              value={globalCap}
              onChange={(e) => setGlobalCap(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Workspace Modules (Checked = Enabled)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {MANAGEABLE_MODULES.map((m) => {
                  const enabled = !disabledModules.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs cursor-pointer"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">{m.label}</span>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => toggleItem(disabledModules, m.id, setDisabledModules)}
                        className="w-4 h-4 accent-blue-600"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                AI Model Availability (Checked = Allowed)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {models.map((m) => {
                  const enabled = !disabledModels.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs cursor-pointer"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{m.name}</span>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => toggleItem(disabledModels, m.id, setDisabledModels)}
                        className="w-4 h-4 accent-blue-600"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Registered Users & Error Monitoring */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Registered Users ({usersList.length})
            </h3>
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2">Plan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {usersList.map((u) => (
                    <tr key={u.uid} className="text-slate-700 dark:text-slate-300">
                      <td className="py-2 pr-3 font-medium">{u.displayName}</td>
                      <td className="py-2 pr-3 font-mono">{u.email}</td>
                      <td className="py-2 capitalize">{u.plan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Error Monitoring
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {[
                ...(overview?.telemetry.recentErrors || []).map((e) => ({
                  id: e.id,
                  source: `server/${e.source}`,
                  code: e.code,
                  message: e.message,
                  time: e.timestamp,
                })),
                ...firestoreErrors.map((e) => ({
                  id: e.id,
                  source: `client/${e.source}`,
                  code: e.code,
                  message: e.message,
                  time: new Date(e.createdAtMs).toISOString(),
                })),
              ].length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No errors recorded. System health is green.</p>
              ) : (
                [
                  ...(overview?.telemetry.recentErrors || []).map((e) => ({
                    id: e.id,
                    source: `server/${e.source}`,
                    code: e.code,
                    message: e.message,
                    time: e.timestamp,
                  })),
                  ...firestoreErrors.map((e) => ({
                    id: e.id,
                    source: `client/${e.source}`,
                    code: e.code,
                    message: e.message,
                    time: new Date(e.createdAtMs).toISOString(),
                  })),
                ]
                  .slice(0, 20)
                  .map((err) => (
                    <div
                      key={err.id}
                      className="p-2.5 rounded-xl border border-rose-500/20 bg-rose-500/5 text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between font-mono text-[11px] text-rose-500">
                        <span>{err.source} · {err.code}</span>
                        <span>{err.time.slice(11, 19)}</span>
                      </div>
                      <div className="text-slate-700 dark:text-slate-200">{err.message}</div>
                    </div>
                  ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
