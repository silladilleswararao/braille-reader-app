import type {BrailleCell} from '../types/app';

export interface BrailleTable {
  id: string;
  name: string;
  convert(text: string): BrailleCell[];
}

export interface BrailleConversionResult {
  cells: BrailleCell[];
  tableName: string;
  usedFallback: boolean;
  fallbackReason?: 'missing-table';
}

/**
 * Encodes 1-based dot numbers (1..6) into a single byte:
 * Bit 0 = Dot 1 (0x01), Bit 1 = Dot 2 (0x02), Bit 2 = Dot 3 (0x04),
 * Bit 3 = Dot 4 (0x08), Bit 4 = Dot 5 (0x10), Bit 5 = Dot 6 (0x20).
 */
export function dotsToByte(dotNumbers: readonly number[]): number {
  let mask = 0;
  for (const d of dotNumbers) {
    if (d >= 1 && d <= 6) {
      mask |= 1 << (d - 1);
    }
  }
  return mask & 0x3f;
}

export function byteToDots(
  byte: number,
): [boolean, boolean, boolean, boolean, boolean, boolean] {
  const b = byte & 0x3f;
  return [
    Boolean(b & 0x01),
    Boolean(b & 0x02),
    Boolean(b & 0x04),
    Boolean(b & 0x08),
    Boolean(b & 0x10),
    Boolean(b & 0x20),
  ];
}

export function byteToUnicode(byte: number): string {
  return String.fromCharCode(0x2800 + (byte & 0x3f));
}

export function describeActiveDots(byte: number): string {
  const dots = byteToDots(byte);
  const raised: number[] = [];
  dots.forEach((isRaised, idx) => {
    if (isRaised) raised.push(idx + 1);
  });
  if (raised.length === 0) return 'No dots (blank space)';
  return `Dots ${raised.join(', ')}`;
}

/** Capital indicator: dot 6 (⠠, 0x20) — emitted as a separate cell before uppercase letters */
export const CAPITAL_SIGN_BYTE = dotsToByte([6]);

/** Number indicator: dots 3,4,5,6 (⠼, 0x3C) — emitted as a separate cell before digit sequences */
export const NUMBER_SIGN_BYTE = dotsToByte([3, 4, 5, 6]);

/** Blank cell: all 6 pins down (⠀, 0x00) */
export const SPACE_BYTE = 0x00;

export const BASE_LATIN_LETTERS: Record<string, number> = {
  a: dotsToByte([1]),
  b: dotsToByte([1, 2]),
  c: dotsToByte([1, 4]),
  d: dotsToByte([1, 4, 5]),
  e: dotsToByte([1, 5]),
  f: dotsToByte([1, 2, 4]),
  g: dotsToByte([1, 2, 4, 5]),
  h: dotsToByte([1, 2, 5]),
  i: dotsToByte([2, 4]),
  j: dotsToByte([2, 4, 5]),
  k: dotsToByte([1, 3]),
  l: dotsToByte([1, 2, 3]),
  m: dotsToByte([1, 3, 4]),
  n: dotsToByte([1, 3, 4, 5]),
  o: dotsToByte([1, 3, 5]),
  p: dotsToByte([1, 2, 3, 4]),
  q: dotsToByte([1, 2, 3, 4, 5]),
  r: dotsToByte([1, 2, 3, 5]),
  s: dotsToByte([2, 3, 4]),
  t: dotsToByte([2, 3, 4, 5]),
  u: dotsToByte([1, 3, 6]),
  v: dotsToByte([1, 2, 3, 6]),
  w: dotsToByte([2, 4, 5, 6]),
  x: dotsToByte([1, 3, 4, 6]),
  y: dotsToByte([1, 3, 4, 5, 6]),
  z: dotsToByte([1, 3, 5, 6]),
};

export const BASE_DIGITS: Record<string, number> = {
  '1': BASE_LATIN_LETTERS.a,
  '2': BASE_LATIN_LETTERS.b,
  '3': BASE_LATIN_LETTERS.c,
  '4': BASE_LATIN_LETTERS.d,
  '5': BASE_LATIN_LETTERS.e,
  '6': BASE_LATIN_LETTERS.f,
  '7': BASE_LATIN_LETTERS.g,
  '8': BASE_LATIN_LETTERS.h,
  '9': BASE_LATIN_LETTERS.i,
  '0': BASE_LATIN_LETTERS.j,
};

export const BASE_PUNCTUATION: Record<string, {byte: number; label: string}> = {
  '.': {byte: dotsToByte([2, 5, 6]), label: 'Period'},
  ',': {byte: dotsToByte([2]), label: 'Comma'},
  '?': {byte: dotsToByte([2, 3, 6]), label: 'Question mark'},
  '!': {byte: dotsToByte([2, 3, 5]), label: 'Exclamation mark'},
  ';': {byte: dotsToByte([2, 3]), label: 'Semicolon'},
  ':': {byte: dotsToByte([2, 5]), label: 'Colon'},
  '-': {byte: dotsToByte([3, 6]), label: 'Hyphen'},
  "'": {byte: dotsToByte([3]), label: 'Apostrophe'},
  '’': {byte: dotsToByte([3]), label: 'Apostrophe'},
  '"': {byte: dotsToByte([2, 3, 5, 6]), label: 'Quote'},
  '(': {byte: dotsToByte([2, 3, 5, 6]), label: 'Open parenthesis'},
  ')': {byte: dotsToByte([2, 3, 5, 6]), label: 'Close parenthesis'},
  '/': {byte: dotsToByte([3, 4]), label: 'Slash'},
  '&': {byte: dotsToByte([1, 2, 3, 4, 6]), label: 'Ampersand'},
  '+': {byte: dotsToByte([2, 3, 5]), label: 'Plus'},
  '=': {byte: dotsToByte([2, 3, 5, 6]), label: 'Equals'},
  '@': {byte: dotsToByte([4]), label: 'At sign'},
  '।': {byte: dotsToByte([2, 5, 6]), label: 'Danda'},
};

export function createCell(
  index: number,
  byte: number,
  label: string,
  sourceChar: string,
  wordIndex: number,
  wordText: string,
  isIndicator = false,
): BrailleCell {
  return {
    index,
    byte: byte & 0x3f,
    unicode: byteToUnicode(byte),
    dots: byteToDots(byte),
    label,
    sourceChar,
    wordIndex,
    wordText,
    isIndicator,
  };
}

export function isUppercaseLetter(ch: string): boolean {
  const lower = ch.toLowerCase();
  const upper = ch.toUpperCase();
  return ch === upper && ch !== lower;
}

export function buildLatinTableConverter(
  extraLetters: Record<string, number>,
  extraPunctuation: Record<string, {byte: number; label: string}> = {},
): (rawText: string) => BrailleCell[] {
  const letters = {...BASE_LATIN_LETTERS, ...extraLetters};
  const punctuation = {...BASE_PUNCTUATION, ...extraPunctuation};

  return (rawText: string): BrailleCell[] => {
    const cleaned = rawText.replace(/\r\n/g, ' ').replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return [];

    const words = cleaned.split(' ');
    const cells: BrailleCell[] = [];

    words.forEach((word, wordIndex) => {
      let inNumberMode = false;

      for (const ch of word) {
        const lower = ch.toLowerCase();

        if (lower in BASE_DIGITS) {
          if (!inNumberMode) {
            cells.push(createCell(cells.length, NUMBER_SIGN_BYTE, 'Number sign', '#', wordIndex, word, true));
            inNumberMode = true;
          }
          cells.push(createCell(cells.length, BASE_DIGITS[lower], ch, ch, wordIndex, word));
        } else if (lower in letters) {
          inNumberMode = false;
          if (isUppercaseLetter(ch)) {
            cells.push(createCell(cells.length, CAPITAL_SIGN_BYTE, 'Capital sign', 'CAP', wordIndex, word, true));
          }
          cells.push(createCell(cells.length, letters[lower], ch, ch, wordIndex, word));
        } else if (ch in punctuation) {
          if (ch !== '.' && ch !== ',') {
            inNumberMode = false;
          }
          const entry = punctuation[ch];
          cells.push(createCell(cells.length, entry.byte, entry.label, ch, wordIndex, word));
        } else {
          // Strip diacritics as graceful ASCII letter fallback
          const folded = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          for (const fch of folded) {
            if (fch in BASE_LATIN_LETTERS) {
              inNumberMode = false;
              if (isUppercaseLetter(ch)) {
                cells.push(createCell(cells.length, CAPITAL_SIGN_BYTE, 'Capital sign', 'CAP', wordIndex, word, true));
              }
              cells.push(createCell(cells.length, BASE_LATIN_LETTERS[fch], ch, ch, wordIndex, word));
            }
          }
        }
      }

      if (wordIndex < words.length - 1) {
        cells.push(createCell(cells.length, SPACE_BYTE, 'Space', ' ', wordIndex, ' '));
      }
    });

    return cells;
  };
}
