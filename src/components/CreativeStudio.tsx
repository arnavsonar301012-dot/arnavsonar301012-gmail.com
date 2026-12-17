import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Eraser,
  Film,
  ImagePlus,
  Loader2,
  Palette,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { useRef, useState, type ChangeEvent } from 'react';
import { generateImageRequest } from '../lib/aiClient';
import type { ModulePromptOptions } from '../shared/validation';
import { MarkdownRenderer } from './MarkdownRenderer';

type CreativeMode =
  | 'image-gen'
  | 'photo-edit'
  | 'bg-remove'
  | 'logo-maker'
  | 'thumbnail'
  | 'video-script';

interface CreativeStudioProps {
  user: User | null;
  dailyTokenLimit: number;
  isStreaming: boolean;
  scriptOutput: string;
  scriptError: string | null;
  requiresSignIn: boolean;
  onRunVideoScript: (prompt: string, options: ModulePromptOptions) => Promise<void>;
  onStopStreaming: () => void;
  onClearScriptError: () => void;
  onRequestSignIn: () => Promise<void>;
  onRecordImageUsage: (tokensUsed: number, estimatedCostUsd: number, dateKey: string) => Promise<void>;
}

const MODES: Array<{
  id: CreativeMode;
  label: string;
  desc: string;
  icon: typeof Palette;
  usesImageGen: boolean;
  needsSourceImage?: boolean;
}> = [
  { id: 'image-gen', label: 'AI Image Generator', desc: 'Create original scenes & concepts from text prompts.', icon: Sparkles, usesImageGen: true },
  { id: 'photo-edit', label: 'AI Photo Editor', desc: 'Upload a photo and describe edits, lighting, or restyling.', icon: Wand2, usesImageGen: true, needsSourceImage: true },
  { id: 'bg-remove', label: 'Background Removal', desc: 'Isolate the subject onto a clean studio backdrop.', icon: Eraser, usesImageGen: true, needsSourceImage: true },
  { id: 'logo-maker', label: 'AI Logo Maker', desc: 'Design clean modern vector-style brand marks.', icon: Palette, usesImageGen: true },
  { id: 'thumbnail', label: 'AI Thumbnail Assistant', desc: 'Generate high-CTR 16:9 YouTube thumbnail artwork.', icon: ImagePlus, usesImageGen: true },
  { id: 'video-script', label: 'AI Video Script Generator', desc: 'Write shot-by-shot scripts with hooks & voiceover.', icon: Film, usesImageGen: false },
];

export function CreativeStudio({
  user,
  dailyTokenLimit,
  isStreaming,
  scriptOutput,
  scriptError,
  requiresSignIn,
  onRunVideoScript,
  onStopStreaming,
  onClearScriptError,
  onRequestSignIn,
  onRecordImageUsage,
}: CreativeStudioProps) {
  const [mode, setMode] = useState<CreativeMode>('image-gen');
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3' | '3:4'>('1:1');
  const [sourceImage, setSourceImage] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
    previewUrl: string;
  } | null>(null);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [imageResult, setImageResult] = useState<{
    dataUrl: string;
    modelId: string;
    note?: string;
  } | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const currentMode = MODES.find((m) => m.id === mode) || MODES[0];

  const handleSourceFile = (e: ChangeEvent<HTMLInputElement>) => {
    setImageError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setImageError('Supported source images: PNG, JPEG, or WebP.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setImageError('Source image must be 4 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      const idx = url.indexOf(',');
      if (idx === -1) return;
      setSourceImage({
        fileName: file.name,
        mimeType: file.type,
        base64Data: url.slice(idx + 1),
        previewUrl: url,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerate = async () => {
    if (requiresSignIn || !user) {
      setImageError('Please sign in with Google to use AI Creative Studio.');
      return;
    }

    if (mode === 'video-script') {
      if (!prompt.trim() || isStreaming) return;
      await onRunVideoScript(prompt.trim(), { creativeTask: 'AI Video Script Generator' });
      return;
    }

    if ((mode === 'photo-edit' || mode === 'bg-remove') && !sourceImage) {
      setImageError('Please upload a source image first for this editing mode.');
      return;
    }

    let engineeredPrompt = prompt.trim();
    if (mode === 'bg-remove') {
      engineeredPrompt = `Isolate the main subject cleanly and remove the background completely onto a solid crisp pure white studio background. Preserve crisp edges and subject lighting. ${engineeredPrompt}`;
    } else if (mode === 'logo-maker') {
      engineeredPrompt = `Minimalist modern vector brand logo mark, clean geometric shapes, balanced negative space, crisp professional graphic design, flat studio presentation: ${engineeredPrompt}`;
    } else if (mode === 'thumbnail') {
      engineeredPrompt = `High-CTR YouTube video thumbnail visual, bold dramatic focal subject, vibrant studio rim lighting, clean composition with clear open space for headline text, no garbled small text: ${engineeredPrompt}`;
    } else if (mode === 'photo-edit') {
      engineeredPrompt = `Edit the uploaded photograph carefully while preserving subject identity and realism: ${engineeredPrompt}`;
    }

    if (!engineeredPrompt) {
      setImageError('Enter a creative prompt to generate.');
      return;
    }

    setImageError(null);
    setGeneratingImage(true);
    try {
      const res = await generateImageRequest({
        user,
        prompt: engineeredPrompt,
        aspectRatio: mode === 'thumbnail' ? '16:9' : aspectRatio,
        sourceImage: sourceImage
          ? { mimeType: sourceImage.mimeType, base64Data: sourceImage.base64Data }
          : undefined,
        dailyTokenLimit,
      });
      setImageResult({
        dataUrl: res.dataUrl,
        modelId: res.modelId,
        note: res.revisedNote,
      });
      await onRecordImageUsage(res.tokensUsed, res.estimatedCostUsd, res.dateKey);
    } catch (err) {
      setImageError(
        err instanceof Error
          ? err.message
          : 'Image generation provider is not configured or unavailable for this API key.'
      );
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleDownloadImage = () => {
    if (!imageResult?.dataUrl) return;
    const link = document.createElement('a');
    link.href = imageResult.dataUrl;
    link.download = `ags-creative-${mode}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            AI Creative Studio
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Generate visuals, edit photos, isolate subjects, craft logos & thumbnails, or write production video scripts.
          </p>
        </div>

        {/* Mode Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setImageError(null);
                  onClearScriptError();
                }}
                className={`p-3 rounded-2xl border text-left transition-all space-y-1.5 ${
                  active
                    ? 'border-blue-500 bg-blue-600/12 text-blue-700 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 text-slate-700 dark:text-slate-300 hover:border-blue-500/40'
                }`}
              >
                <Icon className="w-4 h-4 text-blue-500" />
                <div className="text-xs font-semibold leading-snug">{m.label}</div>
              </button>
            );
          })}
        </div>

        {requiresSignIn && (
          <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              Sign in with Google to run live image generation and video scripts on the backend.
            </p>
            <button
              type="button"
              onClick={() => void onRequestSignIn()}
              className="min-h-[40px] px-4 rounded-full text-xs font-semibold text-white ios-liquid-glass-primary shrink-0"
            >
              Sign in with Google
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 space-y-4">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {currentMode.label}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{currentMode.desc}</p>
            </div>

            {currentMode.usesImageGen && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="creative-aspect" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Aspect Ratio
                  </label>
                  <select
                    id="creative-aspect"
                    value={mode === 'thumbnail' ? '16:9' : aspectRatio}
                    disabled={mode === 'thumbnail'}
                    onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="1:1">1:1 Square (Logo / Post)</option>
                    <option value="16:9">16:9 Widescreen (Thumbnail)</option>
                    <option value="9:16">9:16 Vertical (Shorts / Mobile)</option>
                    <option value="4:3">4:3 Standard</option>
                    <option value="3:4">3:4 Portrait</option>
                  </select>
                </div>

                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSourceFile}
                    className="hidden"
                  />
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {currentMode.needsSourceImage ? 'Source Image (Required)' : 'Reference Image (Optional)'}
                    </span>
                    {sourceImage && (
                      <button
                        type="button"
                        onClick={() => setSourceImage(null)}
                        className="text-xs text-rose-500 hover:underline inline-flex items-center gap-1"
                      >
                        <X className="w-3 h-3" /> Clear
                      </button>
                    )}
                  </div>
                  {sourceImage ? (
                    <div className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                      <img
                        src={sourceImage.previewUrl}
                        alt={sourceImage.fileName}
                        className="w-12 h-12 rounded-lg object-cover"
                      />
                      <span className="text-xs text-slate-700 dark:text-slate-200 truncate">
                        {sourceImage.fileName}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="w-full min-h-[44px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500 flex items-center justify-center gap-2"
                    >
                      <ImagePlus className="w-4 h-4" />
                      Upload Source Photo (PNG / JPG / WebP)
                    </button>
                  )}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="creative-prompt" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Creative Prompt
              </label>
              <textarea
                id="creative-prompt"
                rows={5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  mode === 'bg-remove'
                    ? 'Optional: e.g. keep soft floor shadow'
                    : mode === 'video-script'
                    ? 'Describe your video topic, duration, and target vibe...'
                    : 'Describe visual style, lighting, colors, subject, and mood...'
                }
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>

            {(imageError || scriptError) && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{imageError || scriptError}</span>
              </div>
            )}

            {mode === 'video-script' && isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                className="w-full min-h-[44px] rounded-full ios-liquid-glass-danger text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Square className="w-4 h-4 fill-current" />
                Stop Script
              </button>
            ) : (
              <button
                type="button"
                disabled={generatingImage || (!prompt.trim() && mode !== 'bg-remove')}
                onClick={() => void handleGenerate()}
                className="w-full min-h-[44px] rounded-full ios-liquid-glass-primary text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                {generatingImage ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating via AI Studio Engine...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    {mode === 'video-script' ? 'Generate Video Script' : `Run ${currentMode.label}`}
                  </>
                )}
              </button>
            )}
          </div>

          {/* Output Viewport */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1120]/80 ags-glass p-5 min-h-[400px] flex flex-col">
            {mode === 'video-script' ? (
              <>
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {isStreaming ? 'Writing Video Script...' : 'Generated Video Script'}
                  </span>
                  {scriptOutput && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(scriptOutput);
                        setCopiedScript(true);
                        setTimeout(() => setCopiedScript(false), 1800);
                      }}
                      className="min-h-[34px] px-3 rounded-full ios-liquid-glass-surface text-xs font-medium inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200"
                    >
                      {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedScript ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                {scriptOutput ? (
                  <MarkdownRenderer content={scriptOutput} />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
                    <Film className="w-9 h-9 text-slate-400 mb-3" />
                    <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm">
                      Describe your concept on the left to stream a complete shot-by-shot script with audio & camera cues.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Visual Canvas
                  </span>
                  {imageResult && (
                    <button
                      type="button"
                      onClick={handleDownloadImage}
                      className="min-h-[34px] px-3.5 rounded-full ios-liquid-glass-surface text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PNG
                    </button>
                  )}
                </div>

                {imageResult ? (
                  <div className="space-y-3">
                    <img
                      src={imageResult.dataUrl}
                      alt="Generated creative studio output"
                      className="w-full max-h-[480px] object-contain rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950/30"
                    />
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span>Model: {imageResult.modelId}</span>
                      {imageResult.note && <span className="truncate max-w-xs">{imageResult.note}</span>}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
                    <Palette className="w-9 h-9 text-slate-400 mb-3" />
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Ready for real AI visual synthesis
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                      Powered by server-side image generation APIs. If the active API key does not support image synthesis, a clear configuration message is shown instead of placeholder graphics.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
