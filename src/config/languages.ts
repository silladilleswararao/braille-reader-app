export type BrailleTableId = 'english' | 'bharati' | 'spanish' | 'french' | 'none';

export interface LanguageConfig {
  /** Short ISO 639-1 language key matching src/locales/<code>.json */
  code: string;
  /** Language name written in its own script */
  name: string;
  /** English display name for fallback announcements and aria clarity */
  englishName: string;
  /** BCP-47 locale for SpeechRecognition and speechSynthesis */
  bcp47: string;
  /** Tesseract.js language code (downloaded on demand when selected) */
  ocrCode: string;
  /** Pluggable 6-dot Braille table ID in src/braille/ */
  brailleTable: BrailleTableId;
  /** Spoken aliases recognized by voice commands in English or native script */
  aliases: string[];
}

export const DEFAULT_LANGUAGE_CODE = 'en';

/**
 * Master language registry.
 * English is ALWAYS first and serves as the default and universal fallback.
 *
 * To add a new language:
 * 1. Create src/locales/<code>.json (copy src/locales/en.json and translate).
 * 2. Add one entry below.
 */
export const LANGUAGES: readonly LanguageConfig[] = [
  { code: 'en', name: 'English', englishName: 'English', bcp47: 'en-IN', ocrCode: 'eng', brailleTable: 'english', aliases: ['english', 'inglish', 'ఇంగ్లీష్', 'अंग्रेजी', 'अंग्रेज़ी', 'इंग्लिश', 'ஆங்கிலம்', 'ಇಂಗ್ಲಿಷ್', 'ഇംഗ്ലീഷ്', 'ইংরেজি', 'અંગ્રેજી', 'inglés', 'anglais'] },
  { code: 'hi', name: 'हिन्दी', englishName: 'Hindi', bcp47: 'hi-IN', ocrCode: 'hin', brailleTable: 'bharati', aliases: ['hindi', 'हिन्दी', 'हिंदी', 'హిందీ'] },
  { code: 'te', name: 'తెలుగు', englishName: 'Telugu', bcp47: 'te-IN', ocrCode: 'tel', brailleTable: 'bharati', aliases: ['telugu', 'తెలుగు', 'तेलुगु', 'तेलुगू'] },
  { code: 'ta', name: 'தமிழ்', englishName: 'Tamil', bcp47: 'ta-IN', ocrCode: 'tam', brailleTable: 'bharati', aliases: ['tamil', 'தமிழ்', 'तमिल', 'తమిళం'] },
  { code: 'kn', name: 'ಕನ್ನಡ', englishName: 'Kannada', bcp47: 'kn-IN', ocrCode: 'kan', brailleTable: 'bharati', aliases: ['kannada', 'ಕನ್ನಡ', 'कन्नड़', 'कन्नड', 'కన్నడ'] },
  { code: 'ml', name: 'മലയാളം', englishName: 'Malayalam', bcp47: 'ml-IN', ocrCode: 'mal', brailleTable: 'bharati', aliases: ['malayalam', 'മലയാളം', 'मलयालम', 'మలయాళం'] },
  { code: 'bn', name: 'বাংলা', englishName: 'Bengali', bcp47: 'bn-IN', ocrCode: 'ben', brailleTable: 'bharati', aliases: ['bengali', 'bangla', 'বাংলা', 'बंगाली', 'బెంగాలీ'] },
  { code: 'mr', name: 'मराठी', englishName: 'Marathi', bcp47: 'mr-IN', ocrCode: 'mar', brailleTable: 'bharati', aliases: ['marathi', 'मराठी', 'మరాఠీ'] },
  { code: 'gu', name: 'ગુજરાતી', englishName: 'Gujarati', bcp47: 'gu-IN', ocrCode: 'guj', brailleTable: 'bharati', aliases: ['gujarati', 'ગુજરાતી', 'गुजराती', 'గుజరాతీ'] },
  { code: 'es', name: 'Español', englishName: 'Spanish', bcp47: 'es-ES', ocrCode: 'spa', brailleTable: 'spanish', aliases: ['spanish', 'español', 'espanol', 'स्पेनिश'] },
  { code: 'fr', name: 'Français', englishName: 'French', bcp47: 'fr-FR', ocrCode: 'fra', brailleTable: 'french', aliases: ['french', 'français', 'francais', 'फ्रेंच'] },
];

export type LanguageCode = string;

/**
 * Resolves any short code ("hi") or legacy BCP-47 code ("te-IN") to its LanguageConfig,
 * always falling back to English.
 */
export function getLanguageConfig(codeOrBcp47?: string | null): LanguageConfig {
  if (!codeOrBcp47) return LANGUAGES[0];
  const normalized = codeOrBcp47.trim().toLowerCase();
  const exact = LANGUAGES.find(
    (l) =>
      l.code.toLowerCase() === normalized ||
      l.bcp47.toLowerCase() === normalized,
  );
  if (exact) return exact;

  const prefix = normalized.split('-')[0];
  const byPrefix = LANGUAGES.find((l) => l.code.toLowerCase() === prefix);
  return byPrefix ?? LANGUAGES[0];
}

export function normalizeLanguageCode(codeOrBcp47?: string | null): string {
  return getLanguageConfig(codeOrBcp47).code;
}
