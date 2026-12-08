import {DEFAULT_LANGUAGE_CODE, type LanguageCode} from '../config/languages';

export type {LanguageCode};

export type ScreenId =
  | 'home'
  | 'scan'
  | 'type'
  | 'braille'
  | 'history'
  | 'settings'
  | 'language';

export type ThemeId = 'calm' | 'black-yellow' | 'white-blue';

export type TextSizeId = 'normal' | 'large' | 'xlarge';

export type BleStatus = 'disconnected' | 'connecting' | 'connected' | 'unsupported';

export type StepUnit = 'cell' | 'word';

export interface AppSettings {
  language: LanguageCode;
  voiceEnabled: boolean;
  continuousListening: boolean;
  speechRate: number; // 0.6 to 1.6
  speechVolume: number; // 0.2 to 1.0
  textSize: TextSizeId;
  theme: ThemeId;
  vibrationEnabled: boolean;
  playbackSpeed: number; // cells per second (0.3 to 3.0)
  playbackSpeakAloud: boolean;
  ocrAutoDetect: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: DEFAULT_LANGUAGE_CODE,
  voiceEnabled: true,
  continuousListening: false,
  speechRate: 0.95,
  speechVolume: 1.0,
  textSize: 'normal',
  theme: 'calm',
  vibrationEnabled: true,
  playbackSpeed: 1.0,
  playbackSpeakAloud: true,
  ocrAutoDetect: true,
};

export interface BrailleCell {
  /** Index in the full cell sequence */
  index: number;
  /** 1-byte bitmask where bits 0..5 correspond to Braille dots 1..6 */
  byte: number;
  /** Unicode Braille Pattern character (U+2800 + byte) */
  unicode: string;
  /** Raised state for dots [1, 2, 3, 4, 5, 6] */
  dots: [boolean, boolean, boolean, boolean, boolean, boolean];
  /** Human-readable label for the cell (e.g., "a", "Number sign", "5", "Space") */
  label: string;
  /** Original character from source text */
  sourceChar: string;
  /** Zero-based word index for word-by-word navigation */
  wordIndex: number;
  /** Word text this cell belongs to */
  wordText: string;
  /** Whether this cell is a prefix indicator like number sign */
  isIndicator?: boolean;
}

export interface HistoryEntry {
  id: string;
  content: string;
  language: LanguageCode;
  source: 'scan' | 'type' | 'paste' | 'dictation';
  createdAt: string;
}

export type VoiceCommandType =
  | 'SCAN'
  | 'CAPTURE'
  | 'RETAKE'
  | 'TYPE'
  | 'PASTE'
  | 'CLEAR'
  | 'READ_TEXT'
  | 'START_DICTATION'
  | 'STOP_DICTATION'
  | 'CONNECT'
  | 'SEND'
  | 'DISCONNECT'
  | 'PLAY'
  | 'PAUSE'
  | 'REPEAT'
  | 'NEXT'
  | 'PREVIOUS'
  | 'FASTER'
  | 'SLOWER'
  | 'SETTINGS'
  | 'OPEN_LANGUAGE'
  | 'CHANGE_LANGUAGE'
  | 'HOME'
  | 'BACK'
  | 'HELP'
  | 'STOP'
  | 'HISTORY'
  | 'READ_HISTORY_ITEM'
  | 'INSTALL'
  | 'INCREASE_TEXT'
  | 'DECREASE_TEXT'
  | 'HIGH_CONTRAST_ON'
  | 'HIGH_CONTRAST_OFF'
  | 'VOICE_OFF'
  | 'VOICE_ON'
  | 'TOGGLE_AUTO_DETECT'
  | 'UNKNOWN';

export interface ParsedVoiceCommand {
  type: VoiceCommandType;
  raw: string;
  itemNumber?: number;
  languageCode?: string;
}
