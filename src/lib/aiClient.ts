import type { User } from 'firebase/auth';
import type {
  ModelWithStatus,
  ModuleId,
  ProviderId,
  ProviderStatus,
} from '../shared/models';
import type { ModulePromptOptions } from '../shared/validation';

export interface PlatformRuntimeConfigClient {
  disabledModules: string[];
  disabledModels: string[];
  globalDailyTokenCap: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ProvidersResponse {
  providers: ProviderStatus[];
  models: ModelWithStatus[];
  config?: PlatformRuntimeConfigClient;
}

export interface StreamAttachmentInput {
  kind: 'image' | 'document';
  mimeType: string;
  base64Data: string;
  fileName?: string;
}

export interface StreamCompletionParams {
  user: User;
  modelId: string;
  module: ModuleId;
  prompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  image?: StreamAttachmentInput;
  options?: ModulePromptOptions;
  dailyTokenLimit?: number;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}

export interface StreamCompletionResult {
  fullText: string;
  provider: ProviderId;
  modelId: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  dateKey: string;
}

export interface ImageGenClientResult {
  dataUrl: string;
  mimeType: string;
  modelId: string;
  revisedNote?: string;
  tokensUsed: number;
  estimatedCostUsd: number;
  dateKey: string;
}

export interface AdminOverviewResponse {
  telemetry: {
    dateKey: string;
    activeUsersToday: number;
    todayRequests: number;
    todayTokens: number;
    todayCostUsd: number;
    recentErrors: Array<{
      id: string;
      timestamp: string;
      uid: string;
      source: string;
      code: string;
      message: string;
    }>;
    config: PlatformRuntimeConfigClient;
  };
  providers: ProviderStatus[];
  models: ModelWithStatus[];
}

export async function fetchProviderCatalog(): Promise<ProvidersResponse> {
  const response = await fetch('/api/providers');
  if (!response.ok) {
    throw new Error('Unable to load AI provider catalog.');
  }
  return (await response.json()) as ProvidersResponse;
}

export async function streamAIResponse(
  params: StreamCompletionParams
): Promise<StreamCompletionResult> {
  const idToken = await params.user.getIdToken();

  const response = await fetch('/api/ai/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      modelId: params.modelId,
      module: params.module,
      prompt: params.prompt,
      history: params.history,
      image: params.image,
      options: params.options,
      dailyTokenLimit: params.dailyTokenLimit,
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || `Request failed (${response.status})`);
  }

  if (!response.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let finalMeta: Omit<StreamCompletionResult, 'fullText'> | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const line = chunk
        .split('\n')
        .find((l) => l.startsWith('data:'));
      if (!line) continue;
      const jsonText = line.slice(5).trim();
      if (!jsonText) continue;

      let event: Record<string, unknown>;
      try {
        event = JSON.parse(jsonText) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (event.type === 'delta' && typeof event.text === 'string') {
        fullText += event.text;
        params.onDelta(event.text);
      } else if (event.type === 'error') {
        throw new Error(
          typeof event.error === 'string' ? event.error : 'AI provider returned an error.'
        );
      } else if (event.type === 'done') {
        finalMeta = {
          provider: (event.provider as ProviderId) || 'gemini',
          modelId: String(event.modelId || params.modelId),
          promptTokens: Number(event.promptTokens || 0),
          completionTokens: Number(event.completionTokens || 0),
          totalTokens: Number(event.totalTokens || 0),
          estimatedCostUsd: Number(event.estimatedCostUsd || 0),
          dateKey: String(event.dateKey || new Date().toISOString().slice(0, 10)),
        };
      }
    }
  }

  if (!finalMeta) {
    throw new Error('Stream ended unexpectedly before completion.');
  }

  return {
    fullText,
    ...finalMeta,
  };
}

export async function generateImageRequest(params: {
  user: User;
  prompt: string;
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
  sourceImage?: { mimeType: string; base64Data: string };
  dailyTokenLimit?: number;
}): Promise<ImageGenClientResult> {
  const idToken = await params.user.getIdToken();
  const response = await fetch('/api/ai/image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      prompt: params.prompt,
      aspectRatio: params.aspectRatio,
      sourceImage: params.sourceImage,
      dailyTokenLimit: params.dailyTokenLimit,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as Partial<ImageGenClientResult> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error || `Image generation failed (${response.status})`);
  }
  return payload as ImageGenClientResult;
}

export async function fetchAdminStatus(user: User): Promise<boolean> {
  const idToken = await user.getIdToken();
  const response = await fetch('/api/admin/me', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!response.ok) return false;
  const data = (await response.json().catch(() => ({ isAdmin: false }))) as { isAdmin?: boolean };
  return Boolean(data.isAdmin);
}

export async function fetchAdminOverview(user: User): Promise<AdminOverviewResponse> {
  const idToken = await user.getIdToken();
  const response = await fetch('/api/admin/overview', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = (await response.json().catch(() => ({}))) as Partial<AdminOverviewResponse> & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || `Admin overview failed (${response.status})`);
  }
  return data as AdminOverviewResponse;
}

export async function updateAdminConfig(
  user: User,
  patch: Partial<PlatformRuntimeConfigClient>
): Promise<{ config: PlatformRuntimeConfigClient; models: ModelWithStatus[] }> {
  const idToken = await user.getIdToken();
  const response = await fetch('/api/admin/config', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(patch),
  });
  const data = (await response.json().catch(() => ({}))) as {
    config?: PlatformRuntimeConfigClient;
    models?: ModelWithStatus[];
    error?: string;
  };
  if (!response.ok || !data.config || !data.models) {
    throw new Error(data.error || `Failed to update platform configuration.`);
  }
  return { config: data.config, models: data.models };
}
