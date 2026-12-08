import {createWorker, type Worker} from 'tesseract.js';
import {DEFAULT_LANGUAGE_CODE, getLanguageConfig} from '../config/languages';
import type {LanguageCode} from '../types/app';

let cachedWorker: Worker | null = null;
let cachedLangKey: string | null = null;

/**
 * Builds the on-demand Tesseract language string.
 * - Never preloads unused languages.
 * - When autoDetect is true on a non-English language, combines `<selected>+eng`
 *   so mixed-language pages are detected seamlessly.
 */
export function resolveOcrLanguageKey(
  languageCode: LanguageCode,
  autoDetect: boolean,
): string {
  const lang = getLanguageConfig(languageCode);
  if (lang.code === DEFAULT_LANGUAGE_CODE) {
    return 'eng';
  }
  return autoDetect ? `${lang.ocrCode}+eng` : lang.ocrCode;
}

/**
 * Enhances contrast on a canvas image before OCR so printed text
 * under uneven home lighting is read more reliably.
 */
export function preprocessCanvasForOcr(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const {width, height} = canvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  const contrast = 1.25;
  const intercept = 128 * (1 - contrast);

  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const boosted = Math.max(0, Math.min(255, gray * contrast + intercept));
    data[i] = boosted;
    data[i + 1] = boosted;
    data[i + 2] = boosted;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

async function getWorkerForKey(
  langKey: string,
  onProgress?: (percent: number, status?: string) => void,
): Promise<Worker> {
  if (cachedWorker && cachedLangKey === langKey) {
    return cachedWorker;
  }

  if (cachedWorker) {
    try {
      await cachedWorker.terminate();
    } catch {
      // Ignore cleanup errors
    }
    cachedWorker = null;
    cachedLangKey = null;
  }

  const worker = await createWorker(langKey, 1, {
    logger: (m) => {
      if (typeof m.progress === 'number') {
        onProgress?.(Math.round(m.progress * 100), m.status);
      }
    },
  });

  cachedWorker = worker;
  cachedLangKey = langKey;
  return worker;
}

export interface OcrResult {
  text: string;
  usedEnglishFallback: boolean;
}

export async function runOcr(
  imageSource: HTMLCanvasElement | File | Blob | string,
  languageCode: LanguageCode,
  autoDetect: boolean,
  onProgress?: (percent: number, status?: string) => void,
): Promise<OcrResult> {
  const primaryKey = resolveOcrLanguageKey(languageCode, autoDetect);

  try {
    const worker = await getWorkerForKey(primaryKey, onProgress);
    const result = await worker.recognize(imageSource);
    return {
      text: (result.data.text || '')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim(),
      usedEnglishFallback: false,
    };
  } catch (primaryErr) {
    // If selected language data couldn't be fetched (e.g. offline without cache), fallback to English
    if (primaryKey !== 'eng') {
      const worker = await getWorkerForKey('eng', onProgress);
      const result = await worker.recognize(imageSource);
      return {
        text: (result.data.text || '')
          .replace(/\r\n/g, '\n')
          .replace(/[ \t]+/g, ' ')
          .replace(/\n{3,}/g, '\n\n')
          .trim(),
        usedEnglishFallback: true,
      };
    }
    throw primaryErr;
  }
}
