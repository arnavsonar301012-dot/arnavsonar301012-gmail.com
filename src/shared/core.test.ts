import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getProviderStatuses,
  getModelsWithStatus,
  estimateTokenCount,
  estimateRequestCostUsd,
} from './models';
import {
  BLUEPRINT_LIMITS,
  isValidId,
  sanitizeConversationTitle,
  sanitizeMessageContent,
  buildModuleSystemInstruction,
  isBootstrappedAdminEmail,
} from './validation';
import { checkDailyQuota, summarizeUsageRecords } from './usage';
import { ALL_TRANSLATION_KEYS, t } from './i18n';
import { convertUnitValue, evaluateMathExpression } from './toolsMath';

test('getProviderStatuses disables unconfigured providers and enables configured ones', () => {
  const statuses = getProviderStatuses({
    GEMINI_API_KEY: 'AIzaTestRealKey123',
    OPENAI_API_KEY: '',
    ANTHROPIC_API_KEY: undefined,
  });

  const gemini = statuses.find((s) => s.id === 'gemini');
  const openai = statuses.find((s) => s.id === 'openai');
  const anthropic = statuses.find((s) => s.id === 'anthropic');

  assert.equal(gemini?.configured, true);
  assert.equal(gemini?.primary, true);
  assert.equal(gemini?.optional, false);
  assert.equal(openai?.configured, false);
  assert.equal(openai?.optional, true);
  assert.equal(anthropic?.configured, false);
  assert.equal(anthropic?.optional, true);
});

test('getProviderStatuses rejects placeholder GEMINI_API_KEY', () => {
  const statuses = getProviderStatuses({
    GEMINI_API_KEY: 'MY_GEMINI_API_KEY',
  });
  assert.equal(statuses.find((s) => s.id === 'gemini')?.configured, false);
});

test('getModelsWithStatus works with Gemini alone and disables OpenAI/Claude until configured', () => {
  const models = getModelsWithStatus({ GEMINI_API_KEY: 'real-key' });
  const gemModels = models.filter((m) => m.provider === 'gemini');
  const gem = models.find((m) => m.id === 'gemini-4-hydrogen');
  const gpt = models.find((m) => m.id === 'gpt-4o');
  const claude = models.find((m) => m.id === 'claude-sonnet-4-5');

  assert.equal(gemModels.length, 3);
  assert.ok(gemModels.every((m) => m.configured));
  assert.equal(gem?.configured, true);
  assert.equal(gem?.supportsPdf, true);
  assert.equal(gpt?.configured, false);
  assert.ok(gpt?.disabledReason?.includes('OPENAI_API_KEY'));
  assert.equal(claude?.configured, false);
  assert.ok(claude?.disabledReason?.includes('ANTHROPIC_API_KEY'));

  const adminDisabled = getModelsWithStatus({ GEMINI_API_KEY: 'real-key' }, ['gemini-4-hydrogen']);
  assert.equal(adminDisabled.find((m) => m.id === 'gemini-4-hydrogen')?.configured, false);
});

test('estimateTokenCount and estimateRequestCostUsd compute deterministic values', () => {
  assert.equal(estimateTokenCount(''), 0);
  assert.equal(estimateTokenCount('abcd'), 1);
  assert.equal(estimateTokenCount('abcdefgh'), 2);
  const cost = estimateRequestCostUsd('gemini-4-hydrogen', 1000, 1000);
  assert.ok(cost > 0);
});

test('validation helpers enforce firebase-blueprint boundaries', () => {
  assert.equal(isValidId('conv_123-abc'), true);
  assert.equal(isValidId('bad id with spaces'), false);
  assert.equal(isValidId(''), false);

  const longTitle = 'A'.repeat(300);
  assert.equal(sanitizeConversationTitle(longTitle).length, BLUEPRINT_LIMITS.CONVERSATION_TITLE_MAX);
  assert.equal(sanitizeConversationTitle('   '), 'New Conversation');

  const hugeContent = 'X'.repeat(40000);
  assert.equal(sanitizeMessageContent(hugeContent).length, BLUEPRINT_LIMITS.MESSAGE_CONTENT_MAX);

  assert.equal(isBootstrappedAdminEmail('arnavsonar301012@gmail.com'), true);
  assert.equal(isBootstrappedAdminEmail('ARNAVSONAR301012@GMAIL.COM'), true);
  assert.equal(isBootstrappedAdminEmail('random@example.com'), false);
});

test('buildModuleSystemInstruction includes module-specific parameters for all modules', () => {
  const codingPrompt = buildModuleSystemInstruction('coding', {
    language: 'Rust',
    codingTask: 'Refactor',
  });
  assert.ok(codingPrompt.includes('Rust'));
  assert.ok(codingPrompt.includes('Refactor'));

  const translatorPrompt = buildModuleSystemInstruction('translator', {
    sourceLang: 'Auto-detect',
    targetLang: 'Marathi',
    translationTone: 'Formal',
  });
  assert.ok(translatorPrompt.includes('Marathi'));
  assert.ok(translatorPrompt.includes('Formal'));

  const studyPrompt = buildModuleSystemInstruction('study', {
    studySubject: 'Quiz Generator',
    studyLevel: 'University',
  });
  assert.ok(studyPrompt.includes('Quiz Generator'));
  assert.ok(studyPrompt.includes('Answer Key'));

  const ytHindiPrompt = buildModuleSystemInstruction('youtube-seo', {
    ytToolMode: 'Shorts Ideas',
    ytLanguage: 'Hindi',
  });
  assert.ok(ytHindiPrompt.includes('Hindi'));
  assert.ok(ytHindiPrompt.includes('Shorts Ideas'));
});

test('checkDailyQuota enforces daily token cap and remaining balance', () => {
  const ok = checkDailyQuota(10_000, 100_000, 500);
  assert.equal(ok.allowed, true);
  assert.equal(ok.remainingTokens, 90_000);

  const blocked = checkDailyQuota(100_000, 100_000, 100);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.reason?.includes('Daily token limit reached'));
});

test('summarizeUsageRecords aggregates daily and total metrics accurately', () => {
  const summary = summarizeUsageRecords(
    [
      {
        dateKey: '2026-12-16',
        module: 'chat',
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        promptTokens: 200,
        completionTokens: 300,
        totalTokens: 500,
        estimatedCostUsd: 0.0002,
      },
      {
        dateKey: '2026-12-15',
        module: 'study',
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        promptTokens: 100,
        completionTokens: 200,
        totalTokens: 300,
        estimatedCostUsd: 0.0001,
      },
    ],
    '2026-12-16'
  );

  assert.equal(summary.todayTokens, 500);
  assert.equal(summary.todayRequests, 1);
  assert.equal(summary.totalTokens, 800);
  assert.equal(summary.totalRequests, 2);
  assert.equal(summary.byModule.chat, 500);
  assert.equal(summary.byModule.study, 300);
});

test('evaluateMathExpression safely computes arithmetic and scientific expressions', () => {
  assert.equal(evaluateMathExpression('2 + 3 * 4'), 14);
  assert.equal(evaluateMathExpression('(2 + 3) * 4^2'), 80);
  assert.equal(evaluateMathExpression('sqrt(144) + abs(-8)'), 20);
  assert.equal(Math.round(evaluateMathExpression('sin(30) * 100')) / 100, 0.5);
  assert.throws(() => evaluateMathExpression('10 / 0'));
  assert.throws(() => evaluateMathExpression('window.alert(1)'));
});

test('convertUnitValue converts temperature, length, and data units accurately', () => {
  assert.equal(convertUnitValue('temperature', 'c', 'f', 100), 212);
  assert.equal(convertUnitValue('length', 'km', 'm', 2.5), 2500);
  assert.equal(convertUnitValue('data', 'gb', 'mb', 2), 2048);
});

test('i18n dictionary provides non-empty strings for English, Hindi, and Marathi', () => {
  for (const key of ALL_TRANSLATION_KEYS) {
    assert.ok(t('en', key).length > 0, `Missing en key: ${key}`);
    assert.ok(t('hi', key).length > 0, `Missing hi key: ${key}`);
    assert.ok(t('mr', key).length > 0, `Missing mr key: ${key}`);
  }
});
