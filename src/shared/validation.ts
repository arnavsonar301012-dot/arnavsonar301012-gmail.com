import type { ModuleId } from './models.ts';

export type UiLanguage = 'en' | 'hi' | 'mr';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'arnavsonar301012@gmail.com';

export const BLUEPRINT_LIMITS = {
  ID_MIN: 1,
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  EMAIL_MIN: 3,
  EMAIL_MAX: 254,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 120,
  PHOTO_URL_MAX: 500,
  CONVERSATION_TITLE_MIN: 1,
  CONVERSATION_TITLE_MAX: 160,
  LAST_MESSAGE_PREVIEW_MAX: 240,
  MESSAGE_CONTENT_MIN: 1,
  MESSAGE_CONTENT_MAX: 32000,
  PROVIDER_MAX: 40,
  MODEL_MAX: 80,
  IMAGE_MIME_MAX: 64,
  ATTACHMENT_NAME_MAX: 160,
  NOTE_TITLE_MAX: 160,
  NOTE_CONTENT_MAX: 20000,
  NOTE_CATEGORY_MAX: 40,
  FAV_TITLE_MAX: 120,
  FAV_PROMPT_MAX: 4000,
  DATE_KEY_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  DAILY_TOKEN_LIMIT_MIN: 1000,
  DAILY_TOKEN_LIMIT_MAX: 500000,
  DAILY_TOKEN_LIMIT_DEFAULT: 100000,
  TTS_RATE_MIN: 0.5,
  TTS_RATE_MAX: 2.0,
} as const;

export function isValidId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= BLUEPRINT_LIMITS.ID_MIN &&
    id.length <= BLUEPRINT_LIMITS.ID_MAX &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(id)
  );
}

export function clampString(input: string, maxLength: number): string {
  const normalized = input.trim();
  if (normalized.length <= maxLength) return normalized;
  return normalized.slice(0, maxLength);
}

export function sanitizeConversationTitle(rawTitle: string): string {
  const cleaned = rawTitle.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Conversation';
  return clampString(cleaned, BLUEPRINT_LIMITS.CONVERSATION_TITLE_MAX);
}

export function sanitizeMessagePreview(content: string): string {
  const cleaned = content.replace(/\s+/g, ' ').trim();
  return clampString(cleaned, BLUEPRINT_LIMITS.LAST_MESSAGE_PREVIEW_MAX);
}

export function sanitizeMessageContent(content: string): string {
  return clampString(content, BLUEPRINT_LIMITS.MESSAGE_CONTENT_MAX);
}

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function isBootstrappedAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
}

export interface ModulePromptOptions {
  language?: string;
  codingTask?: string;
  ytAudience?: string;
  ytFormat?: string;
  ytToolMode?: string;
  ytLanguage?: string;
  storyGenre?: string;
  storyTone?: string;
  storyLength?: string;
  sourceLang?: string;
  targetLang?: string;
  translationTone?: string;
  studySubject?: string;
  studyLevel?: string;
  creativeTask?: string;
  summaryFormat?: string;
}

export function buildModuleSystemInstruction(
  module: ModuleId,
  options?: ModulePromptOptions
): string {
  switch (module) {
    case 'coding': {
      const lang = options?.language || 'TypeScript';
      const task = options?.codingTask || 'Generate & Explain';
      const extraPreviewRule =
        task.includes('Website') || task.includes('HTML') || lang === 'HTML / CSS / JS'
          ? 'When building a web UI or interactive demo, return a complete self-contained HTML block (` ```html `) with inline `<style>` and `<script>` so it runs cleanly in the live sandbox preview.'
          : '';
      return [
        'You are AGS AI ASSISTANT in AI Coding Lab mode.',
        `Primary language/stack: ${lang}. Task focus: ${task}.`,
        'Provide clean, production-grade, secure code inside fenced markdown blocks with explicit language tags.',
        extraPreviewRule,
        'Include concise architectural reasoning, edge-case notes, and complexity notes without filler.',
      ]
        .filter(Boolean)
        .join(' ');
    }
    case 'youtube-seo': {
      const audience = options?.ytAudience || 'General tech & creators';
      const format = options?.ytFormat || 'Long-form video';
      const toolMode = options?.ytToolMode || 'Full SEO Package';
      const ytLang = options?.ytLanguage || 'English';
      return [
        'You are AGS AI ASSISTANT in YouTube Creator Studio mode.',
        `Target audience: ${audience}. Video format: ${format}. Requested generator: ${toolMode}. Output language: ${ytLang}.`,
        ytLang.toLowerCase().includes('hindi')
          ? 'Write natural, high-retention Hindi (Devanagari + conversational Hinglish hook cues where helpful) tailored for Indian & global Hindi creators.'
          : '',
        'Structure the output with crisp Markdown headings tailored to the requested generator:',
        toolMode === 'Full SEO Package'
          ? '1. High-CTR Titles (5 options) 2. SEO Description 3. Hashtags 4. Comma-Separated Tags (15-20) 5. Shorts Ideas 6. Opening Hook Script 7. Thumbnail Concept & Prompt.'
          : `Focus deeply on "${toolMode}" with ready-to-paste creator assets and actionable CTR optimization tips.`,
      ]
        .filter(Boolean)
        .join('\n');
    }
    case 'story': {
      const genre = options?.storyGenre || 'Sci-Fi';
      const tone = options?.storyTone || 'Cinematic';
      const length = options?.storyLength || 'Medium (~600 words)';
      return [
        'You are AGS AI ASSISTANT in Story Generator mode.',
        `Genre: ${genre}. Tone: ${tone}. Target length: ${length}.`,
        'Write vivid, well-paced fiction with strong sensory detail, natural dialogue, and a memorable ending.',
        'Begin directly with a compelling title as an H2 heading followed by the story.',
      ].join(' ');
    }
    case 'translator': {
      const source = options?.sourceLang || 'Auto-detect';
      const target = options?.targetLang || 'Hindi';
      const tone = options?.translationTone || 'Natural';
      return [
        'You are AGS AI ASSISTANT in Precision Multilingual Translator mode (specialized in English, Hindi, Marathi, and global languages).',
        `Source language: ${source}. Target language: ${target}. Register/Tone: ${tone}.`,
        'If Source language is Auto-detect, explicitly identify the detected source language first.',
        'Output clearly structured sections:',
        '1. **Detected Language** (when auto-detected) and **Translation** — accurate, idiomatic translation in native script preserving meaning and formatting.',
        '2. **Cultural & Nuance Notes** — brief 2-3 bullet explanation of key phrasing choices.',
      ].join('\n');
    }
    case 'creative': {
      const task = options?.creativeTask || 'AI Video Script Generator';
      return [
        'You are AGS AI ASSISTANT in Creative Studio mode.',
        `Creative workflow: ${task}.`,
        'Deliver a production-ready creative blueprint formatted in Markdown: shot-by-shot scene breakdown, camera framing, voiceover/dialogue, sound design cues, and visual prompt notes.',
      ].join(' ');
    }
    case 'study': {
      const subject = options?.studySubject || 'Maths Explanations';
      const level = options?.studyLevel || 'High School / College';
      return [
        'You are AGS AI ASSISTANT in AI Study Assistant mode.',
        `Study module: ${subject}. Academic level: ${level}.`,
        'Teach clearly with step-by-step derivations, intuitive analogies, worked examples, and key takeaways.',
        subject === 'Quiz Generator'
          ? 'Generate 5 high-quality multiple-choice questions followed by a clearly separated **Answer Key & Explanations** section.'
          : 'When a PDF or study passage is attached, base explanations directly on the document and highlight key formulas or definitions.',
      ].join(' ');
    }
    case 'summarizer': {
      const fmt = options?.summaryFormat || 'Executive Bullets';
      return [
        'You are AGS AI ASSISTANT in Smart Text Summarizer mode.',
        `Preferred format: ${fmt}.`,
        'Distill the provided text into clear key takeaways, core facts, and actionable next steps without hallucinating extra details.',
      ].join(' ');
    }
    case 'chat':
    default:
      return [
        'You are AGS AI ASSISTANT ("Your Smart AI. Your Digital World."), a helpful, accurate, and concise AI workspace assistant.',
        'Use clean Markdown formatting when helpful, analyze attached images or PDF documents carefully, verify reasoning step by step, and be direct and clear.',
      ].join(' ');
  }
}
