import {buildLatinTableConverter, dotsToByte, type BrailleTable} from './types';

/**
 * Standard Spanish 6-dot Braille (ONCE).
 */
const SPANISH_LETTERS: Record<string, number> = {
  ñ: dotsToByte([1, 2, 4, 5, 6]),
  á: dotsToByte([1, 2, 3, 5, 6]),
  é: dotsToByte([2, 3, 4, 6]),
  í: dotsToByte([3, 4]),
  ó: dotsToByte([3, 4, 6]),
  ú: dotsToByte([2, 3, 4, 5, 6]),
  ü: dotsToByte([1, 2, 5, 6]),
};

const SPANISH_PUNCTUATION: Record<string, {byte: number; label: string}> = {
  '¿': {byte: dotsToByte([2, 6]), label: 'Inverted question mark'},
  '?': {byte: dotsToByte([2, 6]), label: 'Question mark'},
  '¡': {byte: dotsToByte([2, 3, 5]), label: 'Inverted exclamation'},
  '!': {byte: dotsToByte([2, 3, 5]), label: 'Exclamation mark'},
};

export const spanishBrailleTable: BrailleTable = {
  id: 'spanish',
  name: 'Spanish 6-Dot Braille (ONCE)',
  convert: buildLatinTableConverter(SPANISH_LETTERS, SPANISH_PUNCTUATION),
};
