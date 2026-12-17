export type ProviderId = 'gemini' | 'openai' | 'anthropic';

export type ModuleId =
  | 'chat'
  | 'coding'
  | 'youtube-seo'
  | 'story'
  | 'translator'
  | 'creative'
  | 'study'
  | 'summarizer';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export interface ModelDefinition {
  id: string;
  apiModel: string;
  provider: ProviderId;
  providerLabel: string;
  name: string;
  description: string;
  capabilityLabel: string;
  supportsVision: boolean;
  supportsPdf: boolean;
  supportsStreaming: boolean;
  thinkingLevel?: ThinkingLevel;
  inputCostPer1MTokens: number;
  outputCostPer1MTokens: number;
  maxContextTokens: number;
}

export interface ProviderStatus {
  id: ProviderId;
  name: string;
  configured: boolean;
  primary?: boolean;
  optional?: boolean;
  envVar: string;
  reason?: string;
}

export interface ModelWithStatus extends ModelDefinition {
  configured: boolean;
  disabledReason?: string;
}

export const IMAGE_GENERATION_MODEL = 'gemini-3.1-flash-lite-image';

export const MODEL_CATALOG: readonly ModelDefinition[] = [
  {
    id: 'gemini-4-hydrogen',
    apiModel: 'gemini-4-hydrogen',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    name: 'Gemini 4 Hydrogen',
    description: 'Balanced multimodal intelligence for chat, PDF analysis, and vision.',
    capabilityLabel: 'Balanced · Vision & PDF',
    supportsVision: true,
    supportsPdf: true,
    supportsStreaming: true,
    thinkingLevel: 'medium',
    inputCostPer1MTokens: 0.15,
    outputCostPer1MTokens: 0.6,
    maxContextTokens: 1000000,
  },
  {
    id: 'gemini-4-hydrogen-deep',
    apiModel: 'gemini-4-hydrogen',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    name: 'Gemini 4 Hydrogen Deep',
    description: 'Extended reasoning depth for architecture, debugging, STEM, and strategy.',
    capabilityLabel: 'Deep Reasoning · Vision & PDF',
    supportsVision: true,
    supportsPdf: true,
    supportsStreaming: true,
    thinkingLevel: 'high',
    inputCostPer1MTokens: 0.25,
    outputCostPer1MTokens: 1.0,
    maxContextTokens: 1000000,
  },
  {
    id: 'gemini-3.5-flash-lite',
    apiModel: 'gemini-3.5-flash-lite',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    name: 'Gemini 3.5 Flash Lite',
    description: 'Low-latency lightweight model for rapid translation, summaries, and drafts.',
    capabilityLabel: 'Ultra-Fast · Vision & PDF',
    supportsVision: true,
    supportsPdf: true,
    supportsStreaming: true,
    thinkingLevel: 'minimal',
    inputCostPer1MTokens: 0.075,
    outputCostPer1MTokens: 0.3,
    maxContextTokens: 1000000,
  },
  {
    id: 'gpt-4o',
    apiModel: 'gpt-4o',
    provider: 'openai',
    providerLabel: 'OpenAI',
    name: 'GPT-4o',
    description: 'OpenAI flagship omni model via modular OpenAI adapter.',
    capabilityLabel: 'Multimodal · Adapter',
    supportsVision: true,
    supportsPdf: false,
    supportsStreaming: true,
    inputCostPer1MTokens: 2.5,
    outputCostPer1MTokens: 10.0,
    maxContextTokens: 128000,
  },
  {
    id: 'gpt-4o-mini',
    apiModel: 'gpt-4o-mini',
    provider: 'openai',
    providerLabel: 'OpenAI',
    name: 'GPT-4o Mini',
    description: 'Compact OpenAI model for fast text and code workflows.',
    capabilityLabel: 'Fast · Adapter',
    supportsVision: true,
    supportsPdf: false,
    supportsStreaming: true,
    inputCostPer1MTokens: 0.15,
    outputCostPer1MTokens: 0.6,
    maxContextTokens: 128000,
  },
  {
    id: 'claude-sonnet-4-5',
    apiModel: 'claude-sonnet-4-5',
    provider: 'anthropic',
    providerLabel: 'Anthropic Claude',
    name: 'Claude Sonnet 4.5',
    description: 'Anthropic coding and long-form writing model via modular adapter.',
    capabilityLabel: 'Reasoning · Adapter',
    supportsVision: true,
    supportsPdf: false,
    supportsStreaming: true,
    inputCostPer1MTokens: 3.0,
    outputCostPer1MTokens: 15.0,
    maxContextTokens: 200000,
  },
  {
    id: 'claude-haiku-4-5',
    apiModel: 'claude-haiku-4-5',
    provider: 'anthropic',
    providerLabel: 'Anthropic Claude',
    name: 'Claude Haiku 4.5',
    description: 'Fast Anthropic model for concise tasks via modular adapter.',
    capabilityLabel: 'Fast · Adapter',
    supportsVision: false,
    supportsPdf: false,
    supportsStreaming: true,
    inputCostPer1MTokens: 0.8,
    outputCostPer1MTokens: 4.0,
    maxContextTokens: 200000,
  },
];

export const DEFAULT_PROVIDER: ProviderId = 'gemini';
export const DEFAULT_MODEL_ID = 'gemini-4-hydrogen';

export function hasValidSecret(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed === 'MY_GEMINI_API_KEY' || trimmed.startsWith('YOUR_')) return false;
  return true;
}

export function getProviderStatuses(env: Record<string, string | undefined>): ProviderStatus[] {
  const geminiConfigured = hasValidSecret(env.GEMINI_API_KEY);
  const openaiConfigured = hasValidSecret(env.OPENAI_API_KEY);
  const anthropicConfigured = hasValidSecret(env.ANTHROPIC_API_KEY);

  return [
    {
      id: 'gemini',
      name: 'Google Gemini',
      configured: geminiConfigured,
      primary: true,
      optional: false,
      envVar: 'GEMINI_API_KEY',
      reason: geminiConfigured ? undefined : 'Requires GEMINI_API_KEY in server environment secrets.',
    },
    {
      id: 'openai',
      name: 'OpenAI',
      configured: openaiConfigured,
      primary: false,
      optional: true,
      envVar: 'OPENAI_API_KEY',
      reason: openaiConfigured
        ? undefined
        : 'Optional provider — disabled until OPENAI_API_KEY is configured.',
    },
    {
      id: 'anthropic',
      name: 'Anthropic Claude',
      configured: anthropicConfigured,
      primary: false,
      optional: true,
      envVar: 'ANTHROPIC_API_KEY',
      reason: anthropicConfigured
        ? undefined
        : 'Optional provider — disabled until ANTHROPIC_API_KEY is configured.',
    },
  ];
}

export function getModelsWithStatus(
  env: Record<string, string | undefined>,
  disabledModels: string[] = []
): ModelWithStatus[] {
  const providers = getProviderStatuses(env);
  const byProvider = new Map(providers.map((p) => [p.id, p]));
  const disabledSet = new Set(disabledModels);

  return MODEL_CATALOG.map((model) => {
    const status = byProvider.get(model.provider);
    const adminDisabled = disabledSet.has(model.id);
    const configured = Boolean(status?.configured) && !adminDisabled;
    return {
      ...model,
      configured,
      disabledReason: adminDisabled
        ? 'Temporarily disabled by workspace administrator.'
        : configured
        ? undefined
        : status?.reason,
    };
  });
}

export function findModelById(modelId: string): ModelDefinition | undefined {
  return MODEL_CATALOG.find((m) => m.id === modelId);
}

export function estimateTokenCount(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function estimateRequestCostUsd(
  modelId: string,
  promptTokens: number,
  completionTokens: number
): number {
  const model = findModelById(modelId);
  if (!model) return 0;
  const inputCost = (Math.max(0, promptTokens) / 1_000_000) * model.inputCostPer1MTokens;
  const outputCost = (Math.max(0, completionTokens) / 1_000_000) * model.outputCostPer1MTokens;
  return Number((inputCost + outputCost).toFixed(6));
}
