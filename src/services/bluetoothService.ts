import {BLE_CONFIG} from '../config/ble.config';
import type {BleStatus} from '../types/app';

interface BluetoothRemoteGATTCharacteristicLike {
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValue?: (value: BufferSource) => Promise<void>;
}

interface BluetoothRemoteGATTServiceLike {
  getCharacteristic: (uuid: string) => Promise<BluetoothRemoteGATTCharacteristicLike>;
}

interface BluetoothRemoteGATTServerLike {
  connected: boolean;
  connect: () => Promise<BluetoothRemoteGATTServerLike>;
  disconnect: () => void;
  getPrimaryService: (uuid: string) => Promise<BluetoothRemoteGATTServiceLike>;
}

interface BluetoothDeviceLike extends EventTarget {
  id: string;
  name?: string;
  gatt?: BluetoothRemoteGATTServerLike;
}

interface NavigatorBluetoothLike {
  requestDevice: (options: {
    filters?: Array<{services?: string[]; namePrefix?: string}>;
    acceptAllDevices?: boolean;
    optionalServices?: string[];
  }) => Promise<BluetoothDeviceLike>;
}

function getBluetoothApi(): NavigatorBluetoothLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as unknown as {bluetooth?: NavigatorBluetoothLike};
  return nav.bluetooth ?? null;
}

export function isWebBluetoothSupported(): boolean {
  return getBluetoothApi() !== null;
}

export interface BleListener {
  onStatusChange: (status: BleStatus, deviceName: string | null) => void;
  onUnexpectedDisconnect: () => void;
}

class BrailleBluetoothManager {
  private device: BluetoothDeviceLike | null = null;
  private writeChar: BluetoothRemoteGATTCharacteristicLike | null = null;
  private status: BleStatus = isWebBluetoothSupported() ? 'disconnected' : 'unsupported';
  private deviceName: string | null = null;
  private manualDisconnect = false;
  private reconnectTimer: number | null = null;
  private listener: BleListener | null = null;

  setListener(listener: BleListener | null): void {
    this.listener = listener;
  }

  getStatus(): {status: BleStatus; deviceName: string | null} {
    return {status: this.status, deviceName: this.deviceName};
  }

  private updateStatus(status: BleStatus, deviceName: string | null = this.deviceName): void {
    this.status = status;
    this.deviceName = deviceName;
    this.listener?.onStatusChange(status, deviceName);
  }

  private handleDisconnected = (): void => {
    this.writeChar = null;
    if (this.manualDisconnect) {
      this.updateStatus('disconnected', null);
      return;
    }

    this.updateStatus('disconnected', this.deviceName);
    this.listener?.onUnexpectedDisconnect();
    this.attemptAutoReconnect(1);
  };

  private attemptAutoReconnect(attempt: number): void {
    if (
      this.manualDisconnect ||
      !this.device ||
      attempt > BLE_CONFIG.MAX_RECONNECT_ATTEMPTS
    ) {
      return;
    }

    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
    }

    this.reconnectTimer = window.setTimeout(async () => {
      if (this.manualDisconnect || !this.device?.gatt) return;
      try {
        this.updateStatus('connecting', this.device.name ?? 'Braille Device');
        const server = await this.device.gatt.connect();
        const service = await server.getPrimaryService(BLE_CONFIG.SERVICE_UUID);
        this.writeChar = await service.getCharacteristic(BLE_CONFIG.WRITE_CHARACTERISTIC_UUID);
        this.updateStatus('connected', this.device.name ?? 'Braille Device');
      } catch {
        this.updateStatus('disconnected', this.device?.name ?? null);
        this.attemptAutoReconnect(attempt + 1);
      }
    }, BLE_CONFIG.RECONNECT_DELAY_MS);
  }

  async connect(): Promise<{ok: boolean; error?: 'unsupported' | 'cancelled' | 'failed'; deviceName?: string}> {
    const bt = getBluetoothApi();
    if (!bt) {
      this.updateStatus('unsupported', null);
      return {ok: false, error: 'unsupported'};
    }

    this.manualDisconnect = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    try {
      this.updateStatus('connecting', null);

      const device = await bt.requestDevice({
        filters: [{services: [BLE_CONFIG.SERVICE_UUID]}],
        optionalServices: [BLE_CONFIG.SERVICE_UUID],
      });

      if (this.device) {
        this.device.removeEventListener('gattserverdisconnected', this.handleDisconnected);
      }

      this.device = device;
      this.device.addEventListener('gattserverdisconnected', this.handleDisconnected);

      if (!device.gatt) {
        throw new Error('GATT server not available');
      }

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(BLE_CONFIG.SERVICE_UUID);
      this.writeChar = await service.getCharacteristic(BLE_CONFIG.WRITE_CHARACTERISTIC_UUID);

      const name = device.name || 'ESP32 Braille';
      this.updateStatus('connected', name);
      return {ok: true, deviceName: name};
    } catch (err) {
      this.writeChar = null;
      this.updateStatus('disconnected', null);
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotFoundError' || name === 'AbortError') {
        return {ok: false, error: 'cancelled'};
      }
      return {ok: false, error: 'failed'};
    }
  }

  disconnect(): void {
    this.manualDisconnect = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.device?.gatt?.connected) {
      try {
        this.device.gatt.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.writeChar = null;
    this.updateStatus('disconnected', null);
  }

  private async writeChunk(chunk: Uint8Array): Promise<void> {
    if (!this.writeChar) {
      throw new Error('Bluetooth device not connected');
    }
    // Create a clean ArrayBuffer copy to satisfy BufferSource across browsers
    const buffer = new ArrayBuffer(chunk.byteLength);
    new Uint8Array(buffer).set(chunk);
    if (typeof this.writeChar.writeValueWithoutResponse === 'function') {
      await this.writeChar.writeValueWithoutResponse(buffer);
    } else if (typeof this.writeChar.writeValueWithResponse === 'function') {
      await this.writeChar.writeValueWithResponse(buffer);
    } else if (typeof this.writeChar.writeValue === 'function') {
      await this.writeChar.writeValue(buffer);
    } else {
      throw new Error('BLE characteristic is not writable');
    }
  }

  /**
   * Sends a single 6-dot Braille cell byte (bits 0-5 = dots 1-6).
   */
  async sendSingleCell(byte: number): Promise<boolean> {
    if (!this.writeChar || this.status !== 'connected') {
      return false;
    }
    try {
      await this.writeChunk(new Uint8Array([byte & 0x3f]));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Sends a full Uint8Array of 6-dot Braille bytes in chunks of <= 20 bytes.
   */
  async sendBytes(
    payload: Uint8Array,
    onProgress?: (sent: number, total: number) => void,
  ): Promise<{ok: boolean; sent: number}> {
    if (!this.writeChar || this.status !== 'connected') {
      return {ok: false, sent: 0};
    }

    const total = payload.length;
    let offset = 0;

    try {
      while (offset < total) {
        const end = Math.min(offset + BLE_CONFIG.MAX_CHUNK_BYTES, total);
        const chunk = payload.subarray(offset, end);
        await this.writeChunk(chunk);
        offset = end;
        onProgress?.(offset, total);

        if (offset < total) {
          await new Promise((resolve) => setTimeout(resolve, BLE_CONFIG.CHUNK_DELAY_MS));
        }
      }
      return {ok: true, sent: offset};
    } catch {
      return {ok: false, sent: offset};
    }
  }
}

export const bleManager = new BrailleBluetoothManager();
