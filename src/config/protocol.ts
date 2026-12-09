/**
 * Single-Cell ESP32 Braille Device BLE Protocol Constants.
 *
 * Transport: Nordic UART Service (NUS)
 * - Write characteristic: commands from app -> ESP32 (max 20 bytes/write)
 * - Notify characteristic: status & hardware button notifications ESP32 -> app
 * - Braille cell byte: 0..63 where bit 0..5 = Braille dots 1..6
 */
export const BLE_PROTOCOL = {
  /** Nordic UART Service UUID */
  SERVICE_UUID: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  /** RX Characteristic (Write commands from phone -> ESP32) */
  WRITE_CHARACTERISTIC_UUID: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
  /** TX Characteristic (Notify device status & button presses ESP32 -> phone) */
  NOTIFY_CHARACTERISTIC_UUID: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',
  /** Device advertising name prefix for scanning alongside SERVICE_UUID */
  DEVICE_NAME_PREFIX: 'Sparsha',

  /** BLE 4.0 safe MTU write size */
  MAX_PACKET_BYTES: 20,
  /** Max Braille cell bytes per APPEND_CELLS command (1 cmd byte + 18 cells = 19 <= 20) */
  MAX_APPEND_CELLS: 18,
  /** Inter-packet spacing in ms during buffer upload */
  PACKET_DELAY_MS: 25,

  /** Reconnect policy */
  MAX_RECONNECT_ATTEMPTS: 3,
  RECONNECT_DELAY_MS: 1500,

  /** Speed range in milliseconds per character */
  MIN_SPEED_MS: 300,
  MAX_SPEED_MS: 3000,
  DEFAULT_SPEED_MS: 1000,
  SPEED_STEP_MS: 200,

  /** Cell bitmasks */
  CELL_EMPTY: 0x00,
  CELL_ALL_RAISED: 0x3f,
} as const;

/** Command opcodes (first byte of write packet) */
export const BLE_CMD = {
  CLEAR_BUFFER: 0x10,
  APPEND_CELLS: 0x11,
  PLAY: 0x20,
  PAUSE: 0x21,
  NEXT: 0x22,
  PREV: 0x23,
  REPEAT_CURRENT: 0x24,
  STOP_AND_RESET: 0x25,
  SET_SPEED: 0x30,
  SET_MODE: 0x31,
  TEST_DOT: 0x40,
  SHOW_CELL: 0x41,
  SET_ANGLES: 0x42,
} as const;

/** Mode byte values for SET_MODE (0x31) */
export const BLE_MODE = {
  AUTO: 0,
  MANUAL: 1,
} as const;

/** Notification opcodes sent from ESP32 on Notify characteristic */
export const BLE_NOTIFY = {
  /** 0x80 + state(1B) + currentIndex(2B big-endian) + total(2B big-endian) */
  STATUS: 0x80,
  /** 0x81 + button(1B) */
  BUTTON: 0x81,
} as const;

/** Device playback states reported in 0x80 STATUS notification */
export const BLE_DEVICE_STATE = {
  IDLE: 0,
  PLAYING: 1,
  PAUSED: 2,
} as const;

/** Hardware buttons on ESP32 reported in 0x81 BUTTON notification */
export const BLE_DEVICE_BUTTON = {
  NEXT: 1,
  PAUSE: 2,
  SPEED: 3,
} as const;

export type DevicePlaybackState = 'idle' | 'playing' | 'paused';
export type DeviceButtonName = 'NEXT' | 'PAUSE' | 'SPEED';
export type PlaybackMode = 'auto' | 'manual';

export interface DeviceStatusNotification {
  state: DevicePlaybackState;
  currentIndex: number;
  total: number;
}

export interface DeviceButtonNotification {
  button: DeviceButtonName;
  rawCode: number;
  timestamp: number;
}
