import {DEFAULT_LANGUAGE_CODE, LANGUAGES} from '../config/languages';
import i18n from '../i18n';
import type {LanguageCode, ParsedVoiceCommand, VoiceCommandType} from '../types/app';

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  // Hindi / Marathi
  'एक': 1,
  'दो': 2,
  'तीन': 3,
  'चार': 4,
  'पाँच': 5,
  'पांच': 5,
  // Telugu
  'ఒకటి': 1,
  'రెండు': 2,
  'మూడు': 3,
  'నాలుగు': 4,
  'ఐదు': 5,
  // Spanish
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  // French
  un: 1,
  deux: 2,
  trois: 3,
  quatre: 4,
  cinq: 5,
};

function extractItemNumber(text: string): number | undefined {
  const digitMatch = text.match(/\b(\d{1,2})\b/);
  if (digitMatch) {
    const n = parseInt(digitMatch[1], 10);
    if (n >= 1 && n <= 20) return n;
  }
  const tokens = text.split(/\s+/);
  for (const token of tokens) {
    if (token in NUMBER_WORDS) {
      return NUMBER_WORDS[token];
    }
  }
  return undefined;
}

type CommandBundle = Record<string, string[]>;

function getCommandBundle(langCode: string): CommandBundle {
  const res = i18n.getResourceBundle(langCode, 'translation') as
    | {commands?: CommandBundle}
    | undefined;
  return res?.commands ?? {};
}

function getCombinedPhrases(key: string, currentLang: string): string[] {
  const active = getCommandBundle(currentLang)[key] ?? [];
  const english =
    currentLang === DEFAULT_LANGUAGE_CODE
      ? []
      : (getCommandBundle(DEFAULT_LANGUAGE_CODE)[key] ?? []);
  // Deduplicate while keeping longer phrases first so "stop dictation" matches before "stop"
  return Array.from(new Set([...active, ...english]))
    .map((p) => p.toLowerCase().trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
}

function matchesAnyPhrase(normalized: string, phrases: string[]): boolean {
  for (const phrase of phrases) {
    if (!phrase) continue;
    // Exact or word-boundary match for ASCII phrases, substring match for non-Latin scripts
    if (/^[a-z0-9\s]+$/.test(phrase)) {
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(^|\\s)${escaped}(\\s|$)`, 'i');
      if (regex.test(normalized)) return true;
    } else if (normalized.includes(phrase)) {
      return true;
    }
  }
  return false;
}

/**
 * Checks if the transcript mentions any registered language from src/config/languages.ts.
 */
function matchLanguageTarget(normalized: string): string | null {
  for (const lang of LANGUAGES) {
    const candidates = [
      lang.name.toLowerCase(),
      lang.englishName.toLowerCase(),
      ...lang.aliases.map((a) => a.toLowerCase()),
    ];
    if (matchesAnyPhrase(normalized, candidates)) {
      return lang.code;
    }
  }
  return null;
}

/**
 * Parses voice commands using the selected language's locale command list
 * AND ALWAYS accepts English commands as a universal fallback.
 */
export function parseVoiceCommand(
  rawTranscript: string,
  currentLang: LanguageCode = DEFAULT_LANGUAGE_CODE,
): ParsedVoiceCommand {
  const raw = rawTranscript.trim();
  const normalized = raw
    .toLowerCase()
    .replace(/[.,!?।¿¡"“”'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return {type: 'UNKNOWN', raw};

  // 1. Detect explicit or direct language switching anywhere ("Change language to Hindi", "Hindi", "Telugu", etc.)
  const detectedLang = matchLanguageTarget(normalized);
  if (detectedLang) {
    const changePrefixes = getCombinedPhrases('changeLanguagePrefix', currentLang);
    const wordCount = normalized.split(/\s+/).length;
    if (matchesAnyPhrase(normalized, changePrefixes) || wordCount <= 3) {
      return {type: 'CHANGE_LANGUAGE', raw, languageCode: detectedLang};
    }
  }

  // 2. Stop dictation must be checked before generic "stop"
  if (matchesAnyPhrase(normalized, getCombinedPhrases('stopDictation', currentLang))) {
    return {type: 'STOP_DICTATION', raw};
  }
  if (matchesAnyPhrase(normalized, getCombinedPhrases('startDictation', currentLang))) {
    return {type: 'START_DICTATION', raw};
  }

  // 3. History item number ("Read item 2", "आइटम 2 पढ़ें", etc.)
  const itemNumber = extractItemNumber(normalized);
  if (
    itemNumber !== undefined &&
    matchesAnyPhrase(normalized, getCombinedPhrases('readItem', currentLang))
  ) {
    return {type: 'READ_HISTORY_ITEM', raw, itemNumber};
  }

  // 4. Ordered command checks (most specific first)
  const orderedRules: Array<[string, VoiceCommandType]> = [
    ['openLanguage', 'OPEN_LANGUAGE'],
    ['highContrastOff', 'HIGH_CONTRAST_OFF'],
    ['highContrastOn', 'HIGH_CONTRAST_ON'],
    ['increaseText', 'INCREASE_TEXT'],
    ['decreaseText', 'DECREASE_TEXT'],
    ['voiceOff', 'VOICE_OFF'],
    ['voiceOn', 'VOICE_ON'],
    ['autoDetect', 'TOGGLE_AUTO_DETECT'],
    ['help', 'HELP'],
    ['install', 'INSTALL'],
    ['retake', 'RETAKE'],
    ['capture', 'CAPTURE'],
    ['scan', 'SCAN'],
    ['paste', 'PASTE'],
    ['clear', 'CLEAR'],
    ['readText', 'READ_TEXT'],
    ['type', 'TYPE'],
    ['disconnect', 'DISCONNECT'],
    ['connect', 'CONNECT'],
    ['send', 'SEND'],
    ['pause', 'PAUSE'],
    ['repeat', 'REPEAT'],
    ['next', 'NEXT'],
    ['previous', 'PREVIOUS'],
    ['faster', 'FASTER'],
    ['slower', 'SLOWER'],
    ['play', 'PLAY'],
    ['history', 'HISTORY'],
    ['settings', 'SETTINGS'],
    ['home', 'HOME'],
    ['back', 'BACK'],
    ['stop', 'STOP'],
  ];

  for (const [bundleKey, commandType] of orderedRules) {
    if (matchesAnyPhrase(normalized, getCombinedPhrases(bundleKey, currentLang))) {
      return {type: commandType, raw};
    }
  }

  return {type: 'UNKNOWN', raw};
}
