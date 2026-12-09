import type {BrailleCell} from '../types/app';
import {
  BASE_DIGITS,
  BASE_LATIN_LETTERS,
  BASE_PUNCTUATION,
  CAPITAL_SIGN_BYTE,
  createCell,
  dotsToByte,
  isUppercaseLetter,
  NUMBER_SIGN_BYTE,
  SPACE_BYTE,
  type BrailleTable,
} from './types';

/**
 * Bharati Braille unified 6-dot standard for Indian scripts:
 * Hindi & Marathi (Devanagari), Bengali, Gujarati, Tamil, Telugu, Kannada, Malayalam.
 *
 * All 7 Unicode Indian script blocks follow the ISCII offset layout (0x00..0x7F from block base),
 * allowing unified phonetic mapping to authentic Bharati 6-dot cells.
 */
const INDIC_SCRIPT_BASES = [
  0x0900, // Devanagari (Hindi, Marathi)
  0x0980, // Bengali
  0x0a80, // Gujarati
  0x0b80, // Tamil
  0x0c00, // Telugu
  0x0c80, // Kannada
  0x0d00, // Malayalam
] as const;

/**
 * Bharati Braille byte (or multi-cell sequence) keyed by ISCII Unicode offset (0x00..0x7F).
 */
const BHARATI_OFFSET_MAP: Record<number, number[]> = {
  // Modifiers
  0x01: [dotsToByte([3])], // Chandrabindu
  0x02: [dotsToByte([5, 6])], // Anusvara (dot 5,6)
  0x03: [dotsToByte([6])], // Visarga (dot 6)

  // Independent vowels
  0x05: [dotsToByte([1])], // a
  0x06: [dotsToByte([3, 4, 5])], // aa
  0x07: [dotsToByte([2, 4])], // i
  0x08: [dotsToByte([3, 5])], // ii
  0x09: [dotsToByte([1, 3, 6])], // u
  0x0a: [dotsToByte([1, 2, 5, 6])], // uu
  0x0b: [dotsToByte([5]), dotsToByte([1, 2, 3, 5])], // ri
  0x0e: [dotsToByte([2, 6])], // short e (Dravidian)
  0x0f: [dotsToByte([1, 5])], // e
  0x10: [dotsToByte([3, 4])], // ai
  0x12: [dotsToByte([2, 4, 6])], // short o (Dravidian)
  0x13: [dotsToByte([1, 3, 5])], // o
  0x14: [dotsToByte([2, 4, 6])], // au

  // Consonants
  0x15: [dotsToByte([1, 3])], // ka
  0x16: [dotsToByte([4, 6])], // kha
  0x17: [dotsToByte([1, 2, 4, 5])], // ga
  0x18: [dotsToByte([1, 2, 6])], // gha
  0x19: [dotsToByte([3, 4, 6])], // nga
  0x1a: [dotsToByte([1, 4])], // ca
  0x1b: [dotsToByte([1, 6])], // cha
  0x1c: [dotsToByte([2, 4, 5])], // ja
  0x1d: [dotsToByte([3, 5, 6])], // jha
  0x1e: [dotsToByte([2, 5])], // nya
  0x1f: [dotsToByte([2, 3, 4, 5, 6])], // tta
  0x20: [dotsToByte([2, 4, 5, 6])], // ttha
  0x21: [dotsToByte([1, 2, 4, 6])], // dda
  0x22: [dotsToByte([1, 2, 3, 4, 5, 6])], // ddha
  0x23: [dotsToByte([3, 4, 5, 6])], // nna
  0x24: [dotsToByte([2, 3, 4, 5])], // ta
  0x25: [dotsToByte([1, 4, 5, 6])], // tha
  0x26: [dotsToByte([1, 4, 5])], // da
  0x27: [dotsToByte([2, 3, 4, 6])], // dha
  0x28: [dotsToByte([1, 3, 4, 5])], // na
  0x29: [dotsToByte([5, 6]), dotsToByte([1, 3, 4, 5])], // nnna (Tamil)
  0x2a: [dotsToByte([1, 2, 3, 4])], // pa
  0x2b: [dotsToByte([2, 3, 5])], // pha
  0x2c: [dotsToByte([1, 2])], // ba
  0x2d: [dotsToByte([4, 5])], // bha
  0x2e: [dotsToByte([1, 3, 4])], // ma
  0x2f: [dotsToByte([1, 3, 4, 5, 6])], // ya
  0x30: [dotsToByte([1, 2, 3, 5])], // ra
  0x31: [dotsToByte([1, 2, 4, 5, 6])], // rra (Dravidian)
  0x32: [dotsToByte([1, 2, 3])], // la
  0x33: [dotsToByte([4, 5, 6])], // lla
  0x34: [dotsToByte([1, 2, 3, 5, 6])], // llla (Tamil/Malayalam)
  0x35: [dotsToByte([1, 2, 3, 6])], // va
  0x36: [dotsToByte([1, 4, 6])], // sha
  0x37: [dotsToByte([1, 2, 3, 4, 6])], // ssa
  0x38: [dotsToByte([2, 3, 4])], // sa
  0x39: [dotsToByte([1, 2, 5])], // ha

  // Dependent vowel signs (matras)
  0x3e: [dotsToByte([3, 4, 5])], // aa matra
  0x3f: [dotsToByte([2, 4])], // i matra
  0x40: [dotsToByte([3, 5])], // ii matra
  0x41: [dotsToByte([1, 3, 6])], // u matra
  0x42: [dotsToByte([1, 2, 5, 6])], // uu matra
  0x43: [dotsToByte([5]), dotsToByte([1, 2, 3, 5])], // ri matra
  0x46: [dotsToByte([2, 6])], // short e matra
  0x47: [dotsToByte([1, 5])], // e matra
  0x48: [dotsToByte([3, 4])], // ai matra
  0x4a: [dotsToByte([2, 4, 6])], // short o matra
  0x4b: [dotsToByte([1, 3, 5])], // o matra
  0x4c: [dotsToByte([2, 4, 6])], // au matra
  0x4d: [dotsToByte([4])], // Halant / Virama (dot 4)
};

function getIndicOffset(codePoint: number): number | null {
  for (const base of INDIC_SCRIPT_BASES) {
    if (codePoint >= base && codePoint <= base + 0x7f) {
      return codePoint - base;
    }
  }
  return null;
}

export const bharatiBrailleTable: BrailleTable = {
  id: 'bharati',
  name: 'Bharati 6-Dot Braille',
  convert(rawText: string): BrailleCell[] {
    const cleaned = rawText.replace(/\r\n/g, ' ').replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return [];

    const words = cleaned.split(' ');
    const cells: BrailleCell[] = [];

    words.forEach((word, wordIndex) => {
      let inNumberMode = false;

      for (const ch of word) {
        const cp = ch.codePointAt(0) ?? 0;
        const offset = getIndicOffset(cp);

        // Local script digits (offset 0x66..0x6F correspond to 0..9 across all 7 blocks)
        if (offset !== null && offset >= 0x66 && offset <= 0x6f) {
          const asciiDigit = String(offset - 0x66);
          if (!inNumberMode) {
            cells.push(createCell(cells.length, NUMBER_SIGN_BYTE, 'Number sign', '#', wordIndex, word, true));
            inNumberMode = true;
          }
          cells.push(createCell(cells.length, BASE_DIGITS[asciiDigit], ch, ch, wordIndex, word));
          continue;
        }

        // Bharati script vowels, matras, consonants, modifiers
        if (offset !== null && offset in BHARATI_OFFSET_MAP) {
          inNumberMode = false;
          const bytes = BHARATI_OFFSET_MAP[offset];
          bytes.forEach((b, idx) => {
            cells.push(createCell(cells.length, b, ch, ch, wordIndex, word, idx === 0 && bytes.length > 1));
          });
          continue;
        }

        // Embedded ASCII digits, English letters, and punctuation
        const lower = ch.toLowerCase();
        if (lower in BASE_DIGITS) {
          if (!inNumberMode) {
            cells.push(createCell(cells.length, NUMBER_SIGN_BYTE, 'Number sign', '#', wordIndex, word, true));
            inNumberMode = true;
          }
          cells.push(createCell(cells.length, BASE_DIGITS[lower], ch, ch, wordIndex, word));
        } else if (lower in BASE_LATIN_LETTERS) {
          inNumberMode = false;
          if (isUppercaseLetter(ch)) {
            cells.push(createCell(cells.length, CAPITAL_SIGN_BYTE, 'Capital sign', 'CAP', wordIndex, word, true));
          }
          cells.push(createCell(cells.length, BASE_LATIN_LETTERS[lower], ch, ch, wordIndex, word));
        } else if (ch in BASE_PUNCTUATION) {
          if (ch !== '.' && ch !== ',') {
            inNumberMode = false;
          }
          const entry = BASE_PUNCTUATION[ch];
          cells.push(createCell(cells.length, entry.byte, entry.label, ch, wordIndex, word));
        }
      }

      if (wordIndex < words.length - 1) {
        cells.push(createCell(cells.length, SPACE_BYTE, 'Space', ' ', wordIndex, ' '));
      }
    });

    return cells;
  },
};
