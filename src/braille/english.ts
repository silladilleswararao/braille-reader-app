import {buildLatinTableConverter, type BrailleTable} from './types';

export const englishBrailleTable: BrailleTable = {
  id: 'english',
  name: 'English 6-Dot Braille (Grade 1)',
  convert: buildLatinTableConverter({}),
};
