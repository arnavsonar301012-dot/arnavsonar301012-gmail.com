import { estimateTokenCount, hasValidSecret } from '../../src/shared/models.ts';
import {
  ProviderError,
  type AIProviderAdapter,
  type ProviderStreamRequest,
  type ProviderStreamResult,
} from './types.ts';

export class OpenAIProviderAdapter implements AIProviderAdapter {
  readonly providerId = 'openai' as const;

  isConfigured(): boolean {
    return hasValidSecret(process.env.OPENAI_API_KEY);
  }

  async streamCompletion(
    request: ProviderStreamRequest,
    onChunk: (deltaText: string) => void
  ): Promise<ProviderStreamResult> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey || !hasValidSecret(apiKey)) {
      throw new ProviderError(
        503,
        'PROVIDER_NOT_CONFIGURED',
        'OpenAI provider is disabled until OPENAI_API_KEY is configured on the server.'
      );
    }

    const userContent = request.image
      ? [
          {
            type: 'image_url',
            image_url: { url: `data:${request.image.mimeType};base64,${request.image.base64Data}` },
          },
          { type: 'text', text: request.prompt },
        ]
      : request.prompt;

    const messages = [
      { role: 'system', content: request.systemInstruction },
      ...request.history.slice(-16).map((h) => ({ role: h.role, content: h.content })),
      { role: 'user', content: userContent },
    ];

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: request.model.apiModel,
        messages,
        stream: true,
      }),
      signal: request.signal,
    });

    if (!response.ok || !response.body) {
      const errorText = await response.text().catch(() => 'OpenAI request failed');
      throw new ProviderError(response.status, 'OPENAI_UPSTREAM_ERROR', errorText);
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
        if (payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const text = parsed.choices?.[0]?.delta?.content;
          if (text) {
            fullText += text;
            onChunk(text);
          }
        } catch {
          // Ignore malformed SSE keepalive frames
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
