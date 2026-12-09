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
  'छह': 6,
  // Telugu
  'ఒకటి': 1,
  'రెండు': 2,
  'మూడు': 3,
  'నాలుగు': 4,
  'ఐదు': 5,
  'ఆరు': 6,
  // Spanish
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  // French
  un: 1,
  deux: 2,
  trois: 3,
  quatre: 4,
  cinq: 5,
  six_fr: 6,
};

function extractNumber(text: string, max: number): number | undefined {
  const digitMatch = text.match(/\b(\d{1,2})\b/);
  if (digitMatch) {
    const n = parseInt(digitMatch[1], 10);
    if (n >= 1 && n <= max) return n;
  }
  const tokens = text.split(/\s+/);
  for (const token of tokens) {
    if (token in NUMBER_WORDS && NUMBER_WORDS[token] <= max) {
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
  return Array.from(new Set([...active, ...english]))
    .map((p) => p.toLowerCase().trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
}

function matchesAnyPhrase(normalized: string, phrases: string[]): boolean {
  for (const phrase of phrases) {
    if (!phrase) continue;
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

  // 1. Language switch ("Change language to Hindi", "English", etc.)
  const detectedLang = matchLanguageTarget(normalized);
  if (detectedLang) {
    const changePrefixes = getCombinedPhrases('changeLanguagePrefix', currentLang);
    const wordCount = normalized.split(/\s+/).length;
    if (matchesAnyPhrase(normalized, changePrefixes) || wordCount <= 3) {
      return {type: 'CHANGE_LANGUAGE', raw, languageCode: detectedLang};
    }
  }

  // 2. Dictation start/stop
  if (matchesAnyPhrase(normalized, getCombinedPhrases('stopDictation', currentLang))) {
    return {type: 'STOP_DICTATION', raw};
  }
  if (matchesAnyPhrase(normalized, getCombinedPhrases('startDictation', currentLang))) {
    return {type: 'START_DICTATION', raw};
  }

  // 3. Test dot 1..6 ("Test dot 3", "dot 5")
  const dotNumber = extractNumber(normalized, 6);
  if (
    dotNumber !== undefined &&
    matchesAnyPhrase(normalized, getCombinedPhrases('testDot', currentLang))
  ) {
    return {
      type: 'TEST_DOT',
      raw,
      dotNumber: dotNumber as 1 | 2 | 3 | 4 | 5 | 6,
    };
  }

  // 4. History item number ("Read item 2")
  const itemNumber = extractNumber(normalized, 20);
  if (
    itemNumber !== undefined &&
    matchesAnyPhrase(normalized, getCombinedPhrases('readItem', currentLang))
  ) {
    return {type: 'READ_HISTORY_ITEM', raw, itemNumber};
  }

  // 5. Ordered command checks (most specific first)
  const orderedRules: Array<[string, VoiceCommandType]> = [
    ['openLanguage', 'OPEN_LANGUAGE'],
    ['autoMode', 'AUTO_MODE'],
    ['manualMode', 'MANUAL_MODE'],
    ['calibrate', 'CALIBRATE'],
    ['demoAZ', 'DEMO_AZ'],
    ['demo', 'DEMO'],
    ['raiseAll', 'RAISE_ALL'],
    ['lowerAll', 'LOWER_ALL'],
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
