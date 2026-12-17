import type { ModelDefinition, ProviderId } from '../../src/shared/models.ts';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface MediaAttachment {
  kind: 'image' | 'document';
  mimeType: string;
  base64Data: string;
  fileName?: string;
}

export type ImageAttachment = MediaAttachment;

export interface ProviderStreamRequest {
  model: ModelDefinition;
  prompt: string;
  history: ChatTurn[];
  systemInstruction: string;
  image?: MediaAttachment;
  signal?: AbortSignal;
}

export interface ProviderStreamResult {
  fullText: string;
  promptTokens: number;
  completionTokens: number;
}

export interface ImageGenerationRequest {
  prompt: string;
  aspectRatio?: string;
  sourceImage?: {
    mimeType: string;
    base64Data: string;
  };
}

export interface ImageGenerationResult {
  dataUrl: string;
  mimeType: string;
  modelId: string;
  revisedNote?: string;
}

export class ProviderError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface AIProviderAdapter {
  readonly providerId: ProviderId;
  isConfigured(): boolean;
  streamCompletion(
    request: ProviderStreamRequest,
    onChunk: (deltaText: string) => void
  ): Promise<ProviderStreamResult>;
}
