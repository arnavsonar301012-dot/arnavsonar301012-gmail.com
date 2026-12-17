import {
  estimateRequestCostUsd,
  findModelById,
  getModelsWithStatus,
  getProviderStatuses,
  type ModelWithStatus,
  type ProviderId,
  type ProviderStatus,
} from '../src/shared/models.ts';
import { ClaudeProviderAdapter } from './providers/claudeProvider.ts';
import { GeminiProviderAdapter } from './providers/geminiProvider.ts';
import { OpenAIProviderAdapter } from './providers/openaiProvider.ts';
import {
  ProviderError,
  type AIProviderAdapter,
  type ChatTurn,
  type ImageGenerationRequest,
  type ImageGenerationResult,
  type MediaAttachment,
} from './providers/types.ts';
import { getPlatformConfig } from './usageLimiter.ts';

export interface RouteStreamInput {
  modelId: string;
  module: string;
  prompt: string;
  history: ChatTurn[];
  systemInstruction: string;
  image?: MediaAttachment;
  signal?: AbortSignal;
}

export interface RouteStreamOutput {
  provider: ProviderId;
  modelId: string;
  fullText: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

class CentralModelRouter {
  private readonly adapters: Map<ProviderId, AIProviderAdapter>;
  private readonly geminiAdapter: GeminiProviderAdapter;

  constructor() {
    this.geminiAdapter = new GeminiProviderAdapter();
    this.adapters = new Map<ProviderId, AIProviderAdapter>([
      ['gemini', this.geminiAdapter],
      ['openai', new OpenAIProviderAdapter()],
      ['anthropic', new ClaudeProviderAdapter()],
    ]);
  }

  getProviders(): ProviderStatus[] {
    return getProviderStatuses(process.env);
  }

  getModels(): ModelWithStatus[] {
    const cfg = getPlatformConfig();
    return getModelsWithStatus(process.env, cfg.disabledModels);
  }

  async stream(
    input: RouteStreamInput,
    onChunk: (deltaText: string) => void
  ): Promise<RouteStreamOutput> {
    const cfg = getPlatformConfig();
    if (cfg.disabledModules.includes(input.module)) {
      throw new ProviderError(
        403,
        'MODULE_DISABLED',
        `The "${input.module}" module is currently disabled by an administrator.`
      );
    }

    const model = findModelById(input.modelId);
    if (!model) {
      throw new ProviderError(400, 'UNKNOWN_MODEL', `Model "${input.modelId}" is not registered.`);
    }

    if (cfg.disabledModels.includes(model.id)) {
      throw new ProviderError(
        403,
        'MODEL_DISABLED',
        `${model.name} is temporarily disabled by an administrator.`
      );
    }

    const adapter = this.adapters.get(model.provider);
    if (!adapter || !adapter.isConfigured()) {
      throw new ProviderError(
        503,
        'PROVIDER_NOT_CONFIGURED',
        `${model.providerLabel} is disabled because its API key is not configured on the server.`
      );
    }

    if (input.image) {
      if (input.image.kind === 'document' && !model.supportsPdf) {
        throw new ProviderError(
          400,
          'PDF_UNSUPPORTED',
          `${model.name} does not support PDF documents. Switch to a Gemini model.`
        );
      }
      if (input.image.kind === 'image' && !model.supportsVision) {
        throw new ProviderError(
          400,
          'VISION_UNSUPPORTED',
          `${model.name} does not support image attachments. Switch to a vision-capable model.`
        );
      }
    }

    const result = await adapter.streamCompletion(
      {
        model,
        prompt: input.prompt,
        history: input.history,
        systemInstruction: input.systemInstruction,
        image: input.image,
        signal: input.signal,
      },
      onChunk
    );

    const totalTokens = result.promptTokens + result.completionTokens;
    const estimatedCostUsd = estimateRequestCostUsd(
      model.id,
      result.promptTokens,
      result.completionTokens
    );

    return {
      provider: model.provider,
      modelId: model.id,
      fullText: result.fullText,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      totalTokens,
      estimatedCostUsd,
    };
  }

  async generateImage(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
    const cfg = getPlatformConfig();
    if (cfg.disabledModules.includes('creative')) {
      throw new ProviderError(
        403,
        'MODULE_DISABLED',
        'Creative Studio is currently disabled by an administrator.'
      );
    }
    if (!this.geminiAdapter.isConfigured()) {
      throw new ProviderError(
        503,
        'PROVIDER_NOT_CONFIGURED',
        'Image generation is unavailable because GEMINI_API_KEY is not configured on the server.'
      );
    }
    return this.geminiAdapter.generateOrEditImage(request);
  }
}

export const modelRouter = new CentralModelRouter();
