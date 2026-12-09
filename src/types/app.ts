import {DEFAULT_LANGUAGE_CODE, type LanguageCode} from '../config/languages';
import {BLE_PROTOCOL, type PlaybackMode} from '../config/protocol';

export type {LanguageCode, PlaybackMode};

export type ScreenId =
  | 'home'
  | 'scan'
  | 'type'
  | 'braille'
  | 'calibrate'
  | 'history'
  | 'settings'
  | 'language';

export type ThemeId = 'calm' | 'black-yellow' | 'white-blue';

export type TextSizeId = 'normal' | 'large' | 'xlarge';

export type BleStatus = 'disconnected' | 'connecting' | 'connected' | 'unsupported';

export interface DotAngleConfig {
  up: number;
  down: number;
}

export type CalibrationAngles = Record<1 | 2 | 3 | 4 | 5 | 6, DotAngleConfig>;

export const DEFAULT_CALIBRATION_ANGLES: CalibrationAngles = {
  1: {up: 90, down: 15},
  2: {up: 90, down: 15},
  3: {up: 90, down: 15},
  4: {up: 90, down: 15},
  5: {up: 90, down: 15},
  6: {up: 90, down: 15},
};

export interface AppSettings {
  language: LanguageCode;
  voiceEnabled: boolean;
  continuousListening: boolean;
  speechRate: number; // 0.6 to 1.6
  speechVolume: number; // 0.2 to 1.0
  textSize: TextSizeId;
  theme: ThemeId;
  vibrationEnabled: boolean;
  /** Milliseconds per Braille character on the single-cell ESP32 (300..3000) */
  charSpeedMs: number;
  /** Auto (device advances automatically) or Manual (step via NEXT/PREV) */
  playbackMode: PlaybackMode;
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
  charSpeedMs: BLE_PROTOCOL.DEFAULT_SPEED_MS,
  playbackMode: 'auto',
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
  /** Human-readable label for the cell (e.g., "a", "Capital sign", "Number sign", "5", "Space") */
  label: string;
  /** Original character from source text */
  sourceChar: string;
  /** Zero-based word index for word-by-word navigation */
  wordIndex: number;
  /** Word text this cell belongs to */
  wordText: string;
  /** Whether this cell is a prefix indicator like capital sign or number sign */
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
  | 'AUTO_MODE'
  | 'MANUAL_MODE'
  | 'CALIBRATE'
  | 'DEMO'
  | 'DEMO_AZ'
  | 'TEST_DOT'
  | 'RAISE_ALL'
  | 'LOWER_ALL'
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
  dotNumber?: 1 | 2 | 3 | 4 | 5 | 6;
  languageCode?: string;
}
