import {buildLatinTableConverter, dotsToByte, type BrailleTable} from './types';

/**
 * Standard French 6-dot Braille (Code Braille Français Uniformisé).
 */
const FRENCH_LETTERS: Record<string, number> = {
  é: dotsToByte([1, 2, 3, 4, 5, 6]),
  è: dotsToByte([2, 3, 4, 6]),
  ê: dotsToByte([1, 2, 6]),
  ë: dotsToByte([1, 2, 4, 6]),
  à: dotsToByte([1, 2, 3, 5, 6]),
  â: dotsToByte([1, 6]),
  ç: dotsToByte([1, 2, 3, 4, 6]),
  î: dotsToByte([1, 4, 6]),
  ï: dotsToByte([1, 2, 4, 5, 6]),
  ô: dotsToByte([1, 4, 5, 6]),
  ù: dotsToByte([2, 3, 4, 5, 6]),
  û: dotsToByte([1, 5, 6]),
  ü: dotsToByte([1, 2, 5, 6]),
  œ: dotsToByte([2, 4, 6]),
};

const FRENCH_PUNCTUATION: Record<string, {byte: number; label: string}> = {
  '«': {byte: dotsToByte([2, 3, 5, 6]), label: 'Open guillemet'},
  '»': {byte: dotsToByte([2, 3, 5, 6]), label: 'Close guillemet'},
};

export const frenchBrailleTable: BrailleTable = {
  id: 'french',
  name: 'French 6-Dot Braille (CBFU)',
  convert: buildLatinTableConverter(FRENCH_LETTERS, FRENCH_PUNCTUATION),
};
