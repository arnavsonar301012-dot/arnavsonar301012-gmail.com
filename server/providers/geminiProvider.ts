import { GoogleGenAI } from '@google/genai';
import {
  IMAGE_GENERATION_MODEL,
  estimateTokenCount,
  hasValidSecret,
} from '../../src/shared/models.ts';
import {
  ProviderError,
  type AIProviderAdapter,
  type ImageGenerationRequest,
  type ImageGenerationResult,
  type ProviderStreamRequest,
  type ProviderStreamResult,
} from './types.ts';

function mapGeminiError(error: unknown): ProviderError {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return new ProviderError(
      403,
      'GEMINI_AUTH_ERROR',
      'Gemini API key is invalid or lacks permissions for this model. Verify GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return new ProviderError(
      429,
      'GEMINI_QUOTA_EXCEEDED',
      'Gemini API rate or quota limit reached (or a paid-tier API key is required for this model). Check Settings > Secrets.'
    );
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return new ProviderError(
      404,
      'GEMINI_MODEL_NOT_FOUND',
      'The selected Gemini model is unavailable on this API key. Switch models or verify model access.'
    );
  }
  return new ProviderError(502, 'GEMINI_UPSTREAM_ERROR', `Gemini request failed: ${message}`);
}

export class GeminiProviderAdapter implements AIProviderAdapter {
  readonly providerId = 'gemini' as const;

  isConfigured(): boolean {
    return hasValidSecret(process.env.GEMINI_API_KEY);
  }

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!hasValidSecret(apiKey)) {
      throw new ProviderError(
        503,
        'PROVIDER_NOT_CONFIGURED',
        'Google Gemini API key is not configured on the server.'
      );
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }

  async streamCompletion(
    request: ProviderStreamRequest,
    onChunk: (deltaText: string) => void
  ): Promise<ProviderStreamResult> {
    const ai = this.getClient();

    type ContentBlock =
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string };

    type StepBlock = {
      type: 'user_input' | 'model_output';
      content: ContentBlock[];
    };

    const currentContent: ContentBlock[] = [];
    if (request.image) {
      if (request.image.kind === 'document' || request.image.mimeType === 'application/pdf') {
        currentContent.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: request.image.base64Data,
        });
      } else {
        currentContent.push({
          type: 'image',
          mime_type: request.image.mimeType,
          data: request.image.base64Data,
        });
      }
    }
    currentContent.push({
      type: 'text',
      text: request.prompt,
    });

    const trimmedHistory = request.history.slice(-16);
    const inputPayload =
      trimmedHistory.length > 0
        ? ([
            ...trimmedHistory.map(
              (turn): StepBlock => ({
                type: turn.role === 'user' ? 'user_input' : 'model_output',
                content: [{ type: 'text', text: turn.content }],
              })
            ),
            {
              type: 'user_input',
              content: currentContent,
            } satisfies StepBlock,
          ] as StepBlock[])
        : currentContent;

    const promptTextLength =
      request.systemInstruction.length +
      trimmedHistory.reduce((sum, t) => sum + t.content.length, 0) +
      request.prompt.length;

    let fullText = '';

    try {
      const stream = await ai.interactions.create({
        model: request.model.apiModel,
        input: inputPayload,
        system_instruction: request.systemInstruction,
        generation_config: request.model.thinkingLevel
          ? { thinking_level: request.model.thinkingLevel }
          : undefined,
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (request.signal?.aborted) {
          break;
        }
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          fullText += event.delta.text;
          onChunk(event.delta.text);
        }
      }
    } catch (error) {
      throw mapGeminiError(error);
    }

    const attachmentTokenOverhead = request.image
      ? request.image.kind === 'document'
        ? 1200
        : 258
      : 0;
    const promptTokens = estimateTokenCount('x'.repeat(promptTextLength)) + attachmentTokenOverhead;
    const completionTokens = estimateTokenCount(fullText);

    return {
      fullText,
      promptTokens,
      completionTokens,
    };
  }

  async generateOrEditImage(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
    const ai = this.getClient();

    const input = request.sourceImage
      ? [
          {
            type: 'image' as const,
            mime_type: request.sourceImage.mimeType,
            data: request.sourceImage.base64Data,
          },
          {
            type: 'text' as const,
            text: request.prompt,
          },
        ]
      : request.prompt;

    try {
      const interaction = await ai.interactions.create({
        model: IMAGE_GENERATION_MODEL,
        input,
        response_format: {
          type: 'image',
          aspect_ratio: request.aspectRatio || '1:1',
        } as unknown as { type: 'image' },
        store: false,
      });

      const img = interaction.output_image;
      if (img?.data) {
        const mimeType = img.mime_type || 'image/png';
        return {
          dataUrl: `data:${mimeType};base64,${img.data}`,
          mimeType,
          modelId: IMAGE_GENERATION_MODEL,
          revisedNote: interaction.output_text || undefined,
        };
      }

      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'image' && block.data) {
              const mimeType = block.mime_type || 'image/png';
              return {
                dataUrl: `data:${mimeType};base64,${block.data}`,
                mimeType,
                modelId: IMAGE_GENERATION_MODEL,
                revisedNote: interaction.output_text || undefined,
              };
            }
          }
        }
      }

      throw new ProviderError(
        502,
        'IMAGE_EMPTY_OUTPUT',
        interaction.output_text || 'The image model did not return image data for this prompt.'
      );
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw mapGeminiError(error);
    }
  }
}
