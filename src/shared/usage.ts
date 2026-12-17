import type { ModuleId } from './models.ts';
import { getUtcDateKey } from './validation.ts';

export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX_REQUESTS = 25;

export interface UsageEntry {
  dateKey: string;
  module: ModuleId;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface QuotaCheckResult {
  allowed: boolean;
  remainingTokens: number;
  usedTokens: number;
  dailyLimit: number;
  reason?: string;
}

export function checkDailyQuota(
  usedTodayTokens: number,
  dailyLimit: number,
  estimatedIncomingTokens: number
): QuotaCheckResult {
  const safeUsed = Math.max(0, usedTodayTokens);
  const safeLimit = Math.max(1000, dailyLimit);
  const remaining = Math.max(0, safeLimit - safeUsed);

  if (safeUsed >= safeLimit) {
    return {
      allowed: false,
      remainingTokens: 0,
      usedTokens: safeUsed,
      dailyLimit: safeLimit,
      reason: `Daily token limit reached (${safeUsed.toLocaleString()} / ${safeLimit.toLocaleString()}). Increase your cap in Settings or wait until UTC midnight.`,
    };
  }

  if (estimatedIncomingTokens > remaining + 500) {
    return {
      allowed: false,
      remainingTokens: remaining,
      usedTokens: safeUsed,
      dailyLimit: safeLimit,
      reason: `Request exceeds remaining daily token budget (${remaining.toLocaleString()} tokens left).`,
    };
  }

  return {
    allowed: true,
    remainingTokens: remaining,
    usedTokens: safeUsed,
    dailyLimit: safeLimit,
  };
}

export interface UsageSummary {
  todayTokens: number;
  todayCostUsd: number;
  todayRequests: number;
  totalTokens: number;
  totalCostUsd: number;
  totalRequests: number;
  byModule: Record<ModuleId, number>;
}

export function summarizeUsageRecords(
  records: UsageEntry[],
  dateKey: string = getUtcDateKey()
): UsageSummary {
  const byModule: Record<ModuleId, number> = {
    chat: 0,
    coding: 0,
    'youtube-seo': 0,
    story: 0,
    translator: 0,
    creative: 0,
    study: 0,
    summarizer: 0,
  };

  let todayTokens = 0;
  let todayCostUsd = 0;
  let todayRequests = 0;
  let totalTokens = 0;
  let totalCostUsd = 0;

  for (const r of records) {
    const tokens = Math.max(0, r.totalTokens || 0);
    const cost = Math.max(0, r.estimatedCostUsd || 0);
    totalTokens += tokens;
    totalCostUsd += cost;
    if (r.module in byModule) {
      byModule[r.module] += tokens;
    }
    if (r.dateKey === dateKey) {
      todayTokens += tokens;
      todayCostUsd += cost;
      todayRequests += 1;
    }
  }

  return {
    todayTokens,
    todayCostUsd: Number(todayCostUsd.toFixed(4)),
    todayRequests,
    totalTokens,
    totalCostUsd: Number(totalCostUsd.toFixed(4)),
    totalRequests: records.length,
    byModule,
  };
}
