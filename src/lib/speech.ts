interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export function getBcp47Lang(langNameOrCode: string | undefined): string {
  const v = (langNameOrCode || '').toLowerCase();
  if (v === 'hi' || v.includes('hindi')) return 'hi-IN';
  if (v === 'mr' || v.includes('marathi')) return 'mr-IN';
  if (v.includes('spanish')) return 'es-ES';
  if (v.includes('french')) return 'fr-FR';
  if (v.includes('german')) return 'de-DE';
  if (v.includes('japanese')) return 'ja-JP';
  if (v.includes('arabic')) return 'ar-SA';
  return 'en-US';
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function createSpeechRecognizer(langCode: string = 'en-US'): SpeechRecognitionInstance | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const instance = new Ctor();
  instance.continuous = true;
  instance.interimResults = true;
  instance.lang = langCode;
  return instance;
}

export function isTextToSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#*_>~]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speakText(
  text: string,
  rate: number,
  onEnd: () => void,
  onError?: () => void,
  langCode: string = 'en-US'
): void {
  if (!isTextToSpeechSupported()) {
    onError?.();
    return;
  }
  window.speechSynthesis.cancel();
  const clean = stripMarkdownForSpeech(text);
  if (!clean) {
    onEnd();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = langCode;
  utterance.rate = Math.min(2.0, Math.max(0.5, rate));
  utterance.onend = onEnd;
  utterance.onerror = () => {
    onError?.();
    onEnd();
  };
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (isTextToSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}
