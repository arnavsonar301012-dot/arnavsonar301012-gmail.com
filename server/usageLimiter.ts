import {
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  checkDailyQuota,
} from '../src/shared/usage.ts';
import { BLUEPRINT_LIMITS, getUtcDateKey } from '../src/shared/validation.ts';

interface RateBucket {
  timestamps: number[];
}

interface DailyUsageBucket {
  dateKey: string;
  tokensUsed: number;
  requestsCount: number;
  costUsd: number;
}

export interface ServerErrorEntry {
  id: string;
  timestamp: string;
  uid: string;
  source: string;
  code: string;
  message: string;
}

export interface PlatformRuntimeConfig {
  disabledModules: string[];
  disabledModels: string[];
  globalDailyTokenCap: number;
  updatedAt: string;
  updatedBy: string;
}

const rateBuckets = new Map<string, RateBucket>();
const dailyUsage = new Map<string, DailyUsageBucket>();
const recentServerErrors: ServerErrorEntry[] = [];
const seenUsers = new Set<string>();

export const SERVER_HARD_DAILY_TOKEN_CAP = BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MAX;

let runtimeConfig: PlatformRuntimeConfig = {
  disabledModules: [],
  disabledModels: [],
  globalDailyTokenCap: SERVER_HARD_DAILY_TOKEN_CAP,
  updatedAt: new Date().toISOString(),
  updatedBy: 'system',
};

export function getPlatformConfig(): PlatformRuntimeConfig {
  return {
    ...runtimeConfig,
    disabledModules: [...runtimeConfig.disabledModules],
    disabledModels: [...runtimeConfig.disabledModels],
  };
}

export function updatePlatformConfig(patch: {
  disabledModules?: string[];
  disabledModels?: string[];
  globalDailyTokenCap?: number;
  updatedBy: string;
}): PlatformRuntimeConfig {
  runtimeConfig = {
    disabledModules: patch.disabledModules ?? runtimeConfig.disabledModules,
    disabledModels: patch.disabledModels ?? runtimeConfig.disabledModels,
    globalDailyTokenCap:
      patch.globalDailyTokenCap !== undefined
        ? Math.min(
            SERVER_HARD_DAILY_TOKEN_CAP,
            Math.max(BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MIN, patch.globalDailyTokenCap)
          )
        : runtimeConfig.globalDailyTokenCap,
    updatedAt: new Date().toISOString(),
    updatedBy: patch.updatedBy,
  };
  return getPlatformConfig();
}

export function checkRateLimit(uid: string): { allowed: boolean; retryAfterSec?: number } {
  seenUsers.add(uid);
  const now = Date.now();
  const bucket = rateBuckets.get(uid) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (bucket.timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
    rateBuckets.set(uid, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  rateBuckets.set(uid, bucket);
  return { allowed: true };
}

export function getServerDailyUsage(uid: string): DailyUsageBucket {
  seenUsers.add(uid);
  const today = getUtcDateKey();
  const existing = dailyUsage.get(uid);
  if (!existing || existing.dateKey !== today) {
    const fresh: DailyUsageBucket = {
      dateKey: today,
      tokensUsed: 0,
      requestsCount: 0,
      costUsd: 0,
    };
    dailyUsage.set(uid, fresh);
    return fresh;
  }
  return existing;
}

export function enforceServerQuota(
  uid: string,
  requestedUserCap: number | undefined,
  estimatedIncomingTokens: number
) {
  const effectiveCap = Math.min(
    runtimeConfig.globalDailyTokenCap,
    Math.max(
      BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MIN,
      requestedUserCap ?? BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_DEFAULT
    )
  );
  const current = getServerDailyUsage(uid);
  return checkDailyQuota(current.tokensUsed, effectiveCap, estimatedIncomingTokens);
}

export function recordServerUsage(uid: string, totalTokens: number, costUsd: number): DailyUsageBucket {
  seenUsers.add(uid);
  const current = getServerDailyUsage(uid);
  current.tokensUsed += Math.max(0, totalTokens);
  current.requestsCount += 1;
  current.costUsd = Number((current.costUsd + Math.max(0, costUsd)).toFixed(6));
  dailyUsage.set(uid, current);
  return current;
}

export function recordServerError(entry: Omit<ServerErrorEntry, 'id' | 'timestamp'>): void {
  recentServerErrors.unshift({
    id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (recentServerErrors.length > 50) {
    recentServerErrors.length = 50;
  }
}

export function getAdminServerTelemetry() {
  const today = getUtcDateKey();
  let todayRequests = 0;
  let todayTokens = 0;
  let todayCostUsd = 0;

  for (const bucket of dailyUsage.values()) {
    if (bucket.dateKey === today) {
      todayRequests += bucket.requestsCount;
      todayTokens += bucket.tokensUsed;
      todayCostUsd += bucket.costUsd;
    }
  }

  return {
    dateKey: today,
    activeUsersToday: seenUsers.size,
    todayRequests,
    todayTokens,
    todayCostUsd: Number(todayCostUsd.toFixed(6)),
    recentErrors: [...recentServerErrors],
    config: getPlatformConfig(),
  };
}
