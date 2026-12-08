import {
  DEFAULT_LANGUAGE_CODE,
  getLanguageConfig,
  type BrailleTableId,
} from '../config/languages';
import type {BrailleCell} from '../types/app';
import {bharatiBrailleTable} from './bharati';
import {englishBrailleTable} from './english';
import {frenchBrailleTable} from './french';
import {spanishBrailleTable} from './spanish';
import {
  byteToDots,
  byteToUnicode,
  describeActiveDots,
  dotsToByte,
  type BrailleConversionResult,
  type BrailleTable,
} from './types';

export {byteToDots, byteToUnicode, describeActiveDots, dotsToByte};
export type {BrailleConversionResult, BrailleTable};

const TABLE_REGISTRY: Partial<Record<BrailleTableId, BrailleTable>> = {
  english: englishBrailleTable,
  bharati: bharatiBrailleTable,
  spanish: spanishBrailleTable,
  french: frenchBrailleTable,
};

export function registerBrailleTable(id: BrailleTableId, table: BrailleTable): void {
  TABLE_REGISTRY[id] = table;
}

export function hasBrailleTable(languageCode: string): boolean {
  const lang = getLanguageConfig(languageCode);
  return Boolean(lang.brailleTable !== 'none' && TABLE_REGISTRY[lang.brailleTable]);
}

/**
 * Full conversion returning rich cells plus fallback status.
 * If a language has no Braille table yet, safely falls back to English
 * without crashing and reports usedFallback = true so the UI/voice can inform the user.
 */
export function convertTextToBraille(
  text: string,
  languageCode: string = DEFAULT_LANGUAGE_CODE,
): BrailleConversionResult {
  const lang = getLanguageConfig(languageCode);
  const table = lang.brailleTable !== 'none' ? TABLE_REGISTRY[lang.brailleTable] : undefined;

  if (!table) {
    return {
      cells: englishBrailleTable.convert(text),
      tableName: `${englishBrailleTable.name} (Fallback)`,
      usedFallback: true,
      fallbackReason: 'missing-table',
    };
  }

  return {
    cells: table.convert(text),
    tableName: table.name,
    usedFallback: false,
  };
}

/**
 * Shared interface required by hardware/Bluetooth consumers:
 * returns an array of 6-dot Braille cell bytes (bits 0..5 = dots 1..6).
 */
export function textToCells(
  text: string,
  languageCode: string = DEFAULT_LANGUAGE_CODE,
): number[] {
  const {cells} = convertTextToBraille(text, languageCode);
  return cells.map((cell) => cell.byte & 0x3f);
}

export function cellsToUnicodeString(cells: BrailleCell[]): string {
  return cells.map((c) => c.unicode).join('');
}

export function cellsToByteArray(cells: BrailleCell[]): Uint8Array {
  const bytes = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i++) {
    bytes[i] = cells[i].byte & 0x3f;
  }
  return bytes;
}

/**
 * Finds the start index of the next or previous word in the cell array.
 */
export function findWordBoundaryIndex(
  cells: BrailleCell[],
  currentIndex: number,
  direction: 'next' | 'previous',
): number {
  if (cells.length === 0) return 0;
  const clamped = Math.max(0, Math.min(currentIndex, cells.length - 1));
  const currentWord = cells[clamped].wordIndex;

  if (direction === 'next') {
    const nextIdx = cells.findIndex(
      (c, i) => i > clamped && c.wordIndex > currentWord && c.byte !== 0x00,
    );
    return nextIdx === -1 ? cells.length - 1 : nextIdx;
  }

  const currentWordStart = cells.findIndex(
    (c) => c.wordIndex === currentWord && c.byte !== 0x00,
  );
  if (currentWordStart !== -1 && currentWordStart < clamped) {
    return currentWordStart;
  }

  const prevWord = Math.max(0, currentWord - 1);
  const prevStart = cells.findIndex(
    (c) => c.wordIndex === prevWord && c.byte !== 0x00,
  );
  return prevStart === -1 ? 0 : prevStart;
}
