import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { z } from 'zod';
import { estimateTokenCount, type ModuleId } from './src/shared/models.ts';
import {
  BLUEPRINT_LIMITS,
  buildModuleSystemInstruction,
  getUtcDateKey,
} from './src/shared/validation.ts';
import {
  requireAdmin,
  requireFirebaseAuth,
  type AuthenticatedRequest,
} from './server/authMiddleware.ts';
import { modelRouter } from './server/modelRouter.ts';
import { ProviderError } from './server/providers/types.ts';
import {
  SERVER_HARD_DAILY_TOKEN_CAP,
  checkRateLimit,
  enforceServerQuota,
  getAdminServerTelemetry,
  getPlatformConfig,
  getServerDailyUsage,
  recordServerError,
  recordServerUsage,
  updatePlatformConfig,
} from './server/usageLimiter.ts';

const ALLOWED_IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;
const ALLOWED_ATTACHMENT_MIMES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
] as const;

const streamRequestSchema = z.object({
  modelId: z.string().min(1).max(BLUEPRINT_LIMITS.MODEL_MAX),
  module: z
    .enum(['chat', 'coding', 'youtube-seo', 'story', 'translator', 'creative', 'study', 'summarizer'])
    .default('chat'),
  prompt: z.string().trim().min(1, 'Prompt cannot be empty.').max(BLUEPRINT_LIMITS.MESSAGE_CONTENT_MAX),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(BLUEPRINT_LIMITS.MESSAGE_CONTENT_MAX),
      })
    )
    .max(20)
    .default([]),
  image: z
    .object({
      mimeType: z.enum(ALLOWED_ATTACHMENT_MIMES),
      base64Data: z
        .string()
        .min(8)
        .max(14_000_000, 'Attached file exceeds maximum size (10 MB).')
        .regex(/^[A-Za-z0-9+/=]+$/, 'Invalid file payload.'),
      kind: z.enum(['image', 'document']).optional(),
      fileName: z.string().max(BLUEPRINT_LIMITS.ATTACHMENT_NAME_MAX).optional(),
    })
    .optional(),
  options: z
    .object({
      language: z.string().max(60).optional(),
      codingTask: z.string().max(60).optional(),
      ytAudience: z.string().max(120).optional(),
      ytFormat: z.string().max(60).optional(),
      ytToolMode: z.string().max(60).optional(),
      ytLanguage: z.string().max(60).optional(),
      storyGenre: z.string().max(60).optional(),
      storyTone: z.string().max(60).optional(),
      storyLength: z.string().max(60).optional(),
      sourceLang: z.string().max(60).optional(),
      targetLang: z.string().max(60).optional(),
      translationTone: z.string().max(60).optional(),
      studySubject: z.string().max(60).optional(),
      studyLevel: z.string().max(60).optional(),
      creativeTask: z.string().max(60).optional(),
      summaryFormat: z.string().max(60).optional(),
    })
    .optional(),
  dailyTokenLimit: z
    .number()
    .int()
    .min(BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MIN)
    .max(SERVER_HARD_DAILY_TOKEN_CAP)
    .optional(),
});

const imageGenSchema = z.object({
  prompt: z.string().trim().min(1, 'Prompt cannot be empty.').max(2000),
  aspectRatio: z.enum(['1:1', '16:9', '9:16', '4:3', '3:4']).default('1:1'),
  sourceImage: z
    .object({
      mimeType: z.enum(ALLOWED_IMAGE_MIMES),
      base64Data: z
        .string()
        .min(8)
        .max(7_000_000, 'Reference image exceeds 5 MB limit.')
        .regex(/^[A-Za-z0-9+/=]+$/, 'Invalid image payload.'),
    })
    .optional(),
  dailyTokenLimit: z
    .number()
    .int()
    .min(BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MIN)
    .max(SERVER_HARD_DAILY_TOKEN_CAP)
    .optional(),
});

const adminConfigPatchSchema = z.object({
  disabledModules: z.array(z.string().max(40)).max(20).optional(),
  disabledModels: z.array(z.string().max(80)).max(30).optional(),
  globalDailyTokenCap: z
    .number()
    .int()
    .min(BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MIN)
    .max(SERVER_HARD_DAILY_TOKEN_CAP)
    .optional(),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'ags-ai-assistant', timestamp: new Date().toISOString() });
  });

  app.get('/api/providers', (_req: Request, res: Response) => {
    res.json({
      providers: modelRouter.getProviders(),
      models: modelRouter.getModels(),
      config: getPlatformConfig(),
    });
  });

  app.get('/api/usage/limits', requireFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
    const uid = req.authUser!.uid;
    const usage = getServerDailyUsage(uid);
    res.json({
      dateKey: usage.dateKey,
      tokensUsed: usage.tokensUsed,
      requestsCount: usage.requestsCount,
      costUsd: usage.costUsd,
      hardDailyCap: getPlatformConfig().globalDailyTokenCap,
    });
  });

  app.get('/api/admin/me', requireFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      isAdmin: Boolean(req.authUser?.isAdmin),
      email: req.authUser?.email || '',
    });
  });

  app.get(
    '/api/admin/overview',
    requireFirebaseAuth,
    requireAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      res.json({
        telemetry: getAdminServerTelemetry(),
        providers: modelRouter.getProviders(),
        models: modelRouter.getModels(),
      });
    }
  );

  app.patch(
    '/api/admin/config',
    requireFirebaseAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = adminConfigPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid config update.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const updated = updatePlatformConfig({
        ...parsed.data,
        updatedBy: req.authUser!.email || req.authUser!.uid,
      });

      res.json({
        config: updated,
        models: modelRouter.getModels(),
      });
    }
  );

  app.post('/api/ai/image', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    const uid = req.authUser!.uid;

    const rateResult = checkRateLimit(uid);
    if (!rateResult.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please retry in ${rateResult.retryAfterSec}s.`,
        code: 'RATE_LIMITED',
      });
      return;
    }

    const parsed = imageGenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid image generation request.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const quotaResult = enforceServerQuota(uid, parsed.data.dailyTokenLimit, 1500);
    if (!quotaResult.allowed) {
      res.status(429).json({
        error: quotaResult.reason || 'Daily token quota exceeded.',
        code: 'QUOTA_EXCEEDED',
      });
      return;
    }

    try {
      const result = await modelRouter.generateImage({
        prompt: parsed.data.prompt,
        aspectRatio: parsed.data.aspectRatio,
        sourceImage: parsed.data.sourceImage,
      });

      recordServerUsage(uid, 1290, 0.015);
      res.json({
        ...result,
        tokensUsed: 1290,
        estimatedCostUsd: 0.015,
        dateKey: getUtcDateKey(),
      });
    } catch (error) {
      if (error instanceof ProviderError) {
        recordServerError({
          uid,
          source: 'api/ai/image',
          code: error.code,
          message: error.message,
        });
        res.status(error.statusCode).json({ error: error.message, code: error.code });
      } else {
        const message = error instanceof Error ? error.message : 'Image generation failed.';
        recordServerError({
          uid,
          source: 'api/ai/image',
          code: 'INTERNAL_ERROR',
          message,
        });
        res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
      }
    }
  });

  app.post('/api/ai/stream', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    const uid = req.authUser!.uid;

    const rateResult = checkRateLimit(uid);
    if (!rateResult.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please retry in ${rateResult.retryAfterSec}s.`,
        code: 'RATE_LIMITED',
      });
      return;
    }

    const parsed = streamRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      res.status(400).json({
        error: firstIssue?.message || 'Invalid request payload.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const { modelId, module, prompt, history, image, options, dailyTokenLimit } = parsed.data;
    const attachment = image
      ? {
          kind:
            image.kind ||
            (image.mimeType === 'application/pdf' ? ('document' as const) : ('image' as const)),
          mimeType: image.mimeType,
          base64Data: image.base64Data,
          fileName: image.fileName,
        }
      : undefined;

    const systemInstruction = buildModuleSystemInstruction(module as ModuleId, options);
    const estimatedInputTokens =
      estimateTokenCount(systemInstruction + prompt) +
      history.reduce((sum, item) => sum + estimateTokenCount(item.content), 0) +
      (attachment ? (attachment.kind === 'document' ? 1200 : 258) : 0);

    const quotaResult = enforceServerQuota(uid, dailyTokenLimit, estimatedInputTokens);
    if (!quotaResult.allowed) {
      res.status(429).json({
        error: quotaResult.reason || 'Daily token quota exceeded.',
        code: 'QUOTA_EXCEEDED',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const abortController = new AbortController();
    req.on('close', () => {
      abortController.abort();
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const result = await modelRouter.stream(
        {
          modelId,
          module,
          prompt,
          history,
          systemInstruction,
          image: attachment,
          signal: abortController.signal,
        },
        (deltaText) => {
          writeEvent({ type: 'delta', text: deltaText });
        }
      );

      recordServerUsage(uid, result.totalTokens, result.estimatedCostUsd);

      writeEvent({
        type: 'done',
        provider: result.provider,
        modelId: result.modelId,
        promptTokens: result.promptTokens,
        completionTokens: result.completionTokens,
        totalTokens: result.totalTokens,
        estimatedCostUsd: result.estimatedCostUsd,
        dateKey: getUtcDateKey(),
      });
      res.end();
    } catch (error) {
      if (error instanceof ProviderError) {
        recordServerError({
          uid,
          source: `api/ai/stream:${module}`,
          code: error.code,
          message: error.message,
        });
        writeEvent({
          type: 'error',
          statusCode: error.statusCode,
          code: error.code,
          error: error.message,
        });
      } else {
        const message = error instanceof Error ? error.message : 'Unexpected server error.';
        recordServerError({
          uid,
          source: `api/ai/stream:${module}`,
          code: 'INTERNAL_ERROR',
          message,
        });
        writeEvent({
          type: 'error',
          statusCode: 500,
          code: 'INTERNAL_ERROR',
          error: message,
        });
      }
      res.end();
    }
  });

  // 404 for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  const httpServer = http.createServer(app);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: !hmrDisabled,
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`AGS AI ASSISTANT server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AGS AI ASSISTANT server:', err);
  process.exit(1);
});
