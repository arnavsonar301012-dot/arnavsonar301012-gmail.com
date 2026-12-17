import { estimateTokenCount, hasValidSecret } from '../../src/shared/models.ts';
import {
  ProviderError,
  type AIProviderAdapter,
  type ProviderStreamRequest,
  type ProviderStreamResult,
} from './types.ts';

export class ClaudeProviderAdapter implements AIProviderAdapter {
  readonly providerId = 'anthropic' as const;

  isConfigured(): boolean {
    return hasValidSecret(process.env.ANTHROPIC_API_KEY);
  }

  async streamCompletion(
    request: ProviderStreamRequest,
    onChunk: (deltaText: string) => void
  ): Promise<ProviderStreamResult> {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey || !hasValidSecret(apiKey)) {
      throw new ProviderError(
        503,
        'PROVIDER_NOT_CONFIGURED',
        'Anthropic Claude provider is disabled until ANTHROPIC_API_KEY is configured on the server.'
      );
    }

    const userContent = request.image
      ? [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: request.image.mimeType,
              data: request.image.base64Data,
            },
          },
          { type: 'text', text: request.prompt },
        ]
      : request.prompt;

    const messages = [
      ...request.history.slice(-16).map((h) => ({ role: h.role, content: h.content })),
      { role: 'user', content: userContent },
    ];

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: request.model.apiModel,
        max_tokens: 4096,
        system: request.systemInstruction,
        messages,
        stream: true,
      }),
      signal: request.signal,
    });

    if (!response.ok || !response.body) {
      const errorText = await response.text().catch(() => 'Anthropic request failed');
      throw new ProviderError(response.status, 'ANTHROPIC_UPSTREAM_ERROR', errorText);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        try {
          const parsed = JSON.parse(payload) as {
            type?: string;
            delta?: { type?: string; text?: string };
          };
          if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
            fullText += parsed.delta.text;
            onChunk(parsed.delta.text);
          }
        } catch {
          // Ignore non-JSON frames
        }
      }
    }

    return {
      fullText,
      promptTokens: estimateTokenCount(request.systemInstruction + request.prompt),
      completionTokens: estimateTokenCount(fullText),
    };
  }
}
