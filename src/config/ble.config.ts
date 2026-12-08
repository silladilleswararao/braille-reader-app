/**
 * Bluetooth Low Energy (BLE) Nordic UART Service configuration
 * for communicating with the ESP32 Braille refreshable display.
 */
export const BLE_CONFIG = {
  /** Nordic UART Service (NUS) UUID */
  SERVICE_UUID: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  /** RX Characteristic (Write from phone to ESP32) */
  WRITE_CHARACTERISTIC_UUID: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
  /** TX Characteristic (Optional notifications from ESP32 to phone) */
  NOTIFY_CHARACTERISTIC_UUID: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',
  /** Maximum bytes per BLE write packet (standard BLE 4.0 MTU safe limit) */
  MAX_CHUNK_BYTES: 20,
  /** Milliseconds between consecutive BLE packets during bulk send */
  CHUNK_DELAY_MS: 25,
  /** Automatic reconnect attempts after unexpected disconnect */
  MAX_RECONNECT_ATTEMPTS: 3,
  /** Delay before each reconnect attempt in milliseconds */
  RECONNECT_DELAY_MS: 1500,
} as const;
