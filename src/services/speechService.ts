import {DEFAULT_LANGUAGE_CODE, getLanguageConfig} from '../config/languages';
import type {LanguageCode} from '../types/app';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((ev: Event) => void) | null;
  onend: ((ev: Event) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export interface SpeakOptions {
  language: LanguageCode;
  rate: number;
  volume: number;
  enabled: boolean;
  onEnd?: () => void;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Finds an installed speechSynthesis voice matching the given language code (or its prefix).
 * Returns null if voices are loaded and no matching voice exists.
 */
export function findVoiceForLanguage(languageCode: LanguageCode): {
  voice: SpeechSynthesisVoice | null;
  voicesLoaded: boolean;
} {
  if (!isSpeechSynthesisSupported()) {
    return {voice: null, voicesLoaded: false};
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) {
    return {voice: null, voicesLoaded: false};
  }

  const config = getLanguageConfig(languageCode);
  const bcpLower = config.bcp47.toLowerCase();
  const shortLower = config.code.toLowerCase();

  const exact = voices.find((v) => v.lang.toLowerCase() === bcpLower);
  if (exact) return {voice: exact, voicesLoaded: true};

  const prefix = voices.find(
    (v) =>
      v.lang.toLowerCase() === shortLower ||
      v.lang.toLowerCase().startsWith(`${shortLower}-`) ||
      v.lang.toLowerCase().startsWith(`${shortLower}_`),
  );
  if (prefix) return {voice: prefix, voicesLoaded: true};

  return {voice: null, voicesLoaded: true};
}

/**
 * Checks whether the browser has an installed voice for a non-English language.
 * Returns true if voices haven't loaded yet (avoids false alarms before onvoiceschanged).
 */
export function isVoiceInstalledForLanguage(languageCode: LanguageCode): boolean {
  const config = getLanguageConfig(languageCode);
  if (config.code === DEFAULT_LANGUAGE_CODE) return true;
  const {voice, voicesLoaded} = findVoiceForLanguage(config.code);
  if (!voicesLoaded) return true;
  return voice !== null;
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation issues
  }
}

export function speakText(text: string, options: SpeakOptions): void {
  if (!options.enabled || !text.trim() || !isSpeechSynthesisSupported()) {
    options.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const config = getLanguageConfig(options.language);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = config.bcp47;
    utterance.rate = Math.max(0.5, Math.min(2, options.rate));
    utterance.volume = Math.max(0, Math.min(1, options.volume));

    const {voice} = findVoiceForLanguage(config.code);
    if (voice) {
      utterance.voice = voice;
    } else if (config.code !== DEFAULT_LANGUAGE_CODE) {
      // Fallback gracefully to English voice if chosen language has no installed voice
      const englishVoice = findVoiceForLanguage(DEFAULT_LANGUAGE_CODE).voice;
      if (englishVoice) {
        utterance.voice = englishVoice;
      }
    }

    if (options.onEnd) {
      utterance.onend = () => options.onEnd?.();
      utterance.onerror = () => options.onEnd?.();
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    options.onEnd?.();
  }
}

export interface RecognitionCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onResult: (transcript: string, isFinal: boolean) => void;
  onError: (errorCode: string) => void;
}

export class VoiceRecognizer {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;

  isSupported(): boolean {
    return isSpeechRecognitionSupported();
  }

  isListening(): boolean {
    return this.active;
  }

  start(
    languageCode: LanguageCode,
    continuous: boolean,
    callbacks: RecognitionCallbacks,
  ): boolean {
    const Ctor =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;

    if (!Ctor) {
      callbacks.onError('unsupported');
      return false;
    }

    this.stop();

    try {
      const config = getLanguageConfig(languageCode);
      const rec = new Ctor();
      rec.lang = config.bcp47;
      rec.continuous = continuous;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        this.active = true;
        callbacks.onStart?.();
      };

      rec.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalText += text;
          } else {
            interim += text;
          }
        }
        if (finalText.trim()) {
          callbacks.onResult(finalText.trim(), true);
        } else if (interim.trim()) {
          callbacks.onResult(interim.trim(), false);
        }
      };

      rec.onerror = (event) => {
        this.active = false;
        callbacks.onError(event.error || 'unknown');
      };

      rec.onend = () => {
        this.active = false;
        callbacks.onEnd?.();
      };

      this.recognition = rec;
      rec.start();
      return true;
    } catch {
      this.active = false;
      callbacks.onError('start-failed');
      return false;
    }
  }

  stop(): void {
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.onerror = null;
        this.recognition.onresult = null;
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.recognition = null;
    }
    this.active = false;
  }
}
