import {
  BLE_CMD,
  BLE_DEVICE_BUTTON,
  BLE_DEVICE_STATE,
  BLE_MODE,
  BLE_NOTIFY,
  BLE_PROTOCOL,
  type DeviceButtonName,
  type DeviceButtonNotification,
  type DevicePlaybackState,
  type DeviceStatusNotification,
  type PlaybackMode,
} from '../config/protocol';
import type {BleStatus} from '../types/app';

interface BluetoothRemoteGATTCharacteristicLike extends EventTarget {
  value?: DataView;
  startNotifications?: () => Promise<BluetoothRemoteGATTCharacteristicLike>;
  stopNotifications?: () => Promise<BluetoothRemoteGATTCharacteristicLike>;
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
  onDeviceStatus?: (status: DeviceStatusNotification) => void;
  onDeviceButton?: (btn: DeviceButtonNotification) => void;
}

function decodeStateByte(byte: number): DevicePlaybackState {
  if (byte === BLE_DEVICE_STATE.PLAYING) return 'playing';
  if (byte === BLE_DEVICE_STATE.PAUSED) return 'paused';
  return 'idle';
}

function decodeButtonByte(byte: number): DeviceButtonName | null {
  if (byte === BLE_DEVICE_BUTTON.NEXT) return 'NEXT';
  if (byte === BLE_DEVICE_BUTTON.PAUSE) return 'PAUSE';
  if (byte === BLE_DEVICE_BUTTON.SPEED) return 'SPEED';
  return null;
}

class BrailleBluetoothManager {
  private device: BluetoothDeviceLike | null = null;
  private writeChar: BluetoothRemoteGATTCharacteristicLike | null = null;
  private notifyChar: BluetoothRemoteGATTCharacteristicLike | null = null;
  private status: BleStatus = isWebBluetoothSupported() ? 'disconnected' : 'unsupported';
  private deviceName: string | null = null;
  private manualDisconnect = false;
  private reconnectTimer: number | null = null;
  private listener: BleListener | null = null;
  private writeChain: Promise<void> = Promise.resolve();

  setListener(listener: BleListener | null): void {
    this.listener = listener;
  }

  getStatus(): {status: BleStatus; deviceName: string | null} {
    return {status: this.status, deviceName: this.deviceName};
  }

  isConnected(): boolean {
    return this.status === 'connected' && this.writeChar !== null;
  }

  private updateStatus(status: BleStatus, deviceName: string | null = this.deviceName): void {
    this.status = status;
    this.deviceName = deviceName;
    this.listener?.onStatusChange(status, deviceName);
  }

  /**
   * Parses incoming notifications from ESP32 Notify characteristic (6E400003-...):
   * - 0x80 + state(1B) + currentIndex(2B big-endian) + total(2B big-endian)
   * - 0x81 + button(1B: 1=NEXT, 2=PAUSE, 3=SPEED)
   */
  private handleNotification = (event: Event): void => {
    const target = event.target as BluetoothRemoteGATTCharacteristicLike | null;
    const view = target?.value;
    if (!view || view.byteLength < 2) return;

    const opcode = view.getUint8(0);

    if (opcode === BLE_NOTIFY.STATUS && view.byteLength >= 6) {
      const state = decodeStateByte(view.getUint8(1));
      const currentIndex = view.getUint16(2, false); // big-endian (high byte first)
      const total = view.getUint16(4, false);
      this.listener?.onDeviceStatus?.({state, currentIndex, total});
      return;
    }

    if (opcode === BLE_NOTIFY.BUTTON && view.byteLength >= 2) {
      const rawCode = view.getUint8(1);
      const button = decodeButtonByte(rawCode);
      if (button) {
        this.listener?.onDeviceButton?.({
          button,
          rawCode,
          timestamp: Date.now(),
        });
      }
    }
  };

  private detachNotifyChar(): void {
    if (this.notifyChar) {
      try {
        this.notifyChar.removeEventListener(
          'characteristicvaluechanged',
          this.handleNotification,
        );
      } catch {
        // Ignore listener removal errors
      }
      this.notifyChar = null;
    }
  }

  private async attachCharacteristics(server: BluetoothRemoteGATTServerLike): Promise<void> {
    const service = await server.getPrimaryService(BLE_PROTOCOL.SERVICE_UUID);
    this.writeChar = await service.getCharacteristic(BLE_PROTOCOL.WRITE_CHARACTERISTIC_UUID);

    this.detachNotifyChar();
    try {
      const notify = await service.getCharacteristic(BLE_PROTOCOL.NOTIFY_CHARACTERISTIC_UUID);
      if (typeof notify.startNotifications === 'function') {
        await notify.startNotifications();
      }
      notify.addEventListener('characteristicvaluechanged', this.handleNotification);
      this.notifyChar = notify;
    } catch {
      // Allow connection even if a mock/older firmware omits TX notifications
      this.notifyChar = null;
    }
  }

  private handleDisconnected = (): void => {
    this.writeChar = null;
    this.detachNotifyChar();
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
      attempt > BLE_PROTOCOL.MAX_RECONNECT_ATTEMPTS
    ) {
      return;
    }

    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
    }

    this.reconnectTimer = window.setTimeout(async () => {
      if (this.manualDisconnect || !this.device?.gatt) return;
      try {
        this.updateStatus('connecting', this.device.name ?? BLE_PROTOCOL.DEVICE_NAME_PREFIX);
        const server = await this.device.gatt.connect();
        await this.attachCharacteristics(server);
        this.updateStatus('connected', this.device.name ?? BLE_PROTOCOL.DEVICE_NAME_PREFIX);
      } catch {
        this.updateStatus('disconnected', this.device?.name ?? null);
        this.attemptAutoReconnect(attempt + 1);
      }
    }, BLE_PROTOCOL.RECONNECT_DELAY_MS);
  }

  /**
   * Scans for the ESP32 Braille device by BOTH Nordic UART Service UUID
   * and device name prefix "Sparsha".
   */
  async connect(): Promise<{
    ok: boolean;
    error?: 'unsupported' | 'cancelled' | 'failed';
    deviceName?: string;
  }> {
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
        filters: [
          {services: [BLE_PROTOCOL.SERVICE_UUID]},
          {namePrefix: BLE_PROTOCOL.DEVICE_NAME_PREFIX},
        ],
        optionalServices: [BLE_PROTOCOL.SERVICE_UUID],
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
      await this.attachCharacteristics(server);

      const name = device.name || `${BLE_PROTOCOL.DEVICE_NAME_PREFIX} ESP32`;
      this.updateStatus('connected', name);
      return {ok: true, deviceName: name};
    } catch (err) {
      this.writeChar = null;
      this.detachNotifyChar();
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
    this.detachNotifyChar();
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

  /**
   * Serializes BLE writes (<= 20 bytes) so concurrent UI/voice commands never collide.
   */
  private enqueuePacket(packet: Uint8Array): Promise<boolean> {
    if (packet.byteLength > BLE_PROTOCOL.MAX_PACKET_BYTES) {
      return Promise.resolve(false);
    }

    const run = async (): Promise<boolean> => {
      if (!this.writeChar || this.status !== 'connected') {
        return false;
      }
      try {
        const buffer = new ArrayBuffer(packet.byteLength);
        new Uint8Array(buffer).set(packet);
        if (typeof this.writeChar.writeValueWithoutResponse === 'function') {
          await this.writeChar.writeValueWithoutResponse(buffer);
        } else if (typeof this.writeChar.writeValueWithResponse === 'function') {
          await this.writeChar.writeValueWithResponse(buffer);
        } else if (typeof this.writeChar.writeValue === 'function') {
          await this.writeChar.writeValue(buffer);
        } else {
          return false;
        }
        return true;
      } catch {
        return false;
      }
    };

    const resultPromise = this.writeChain.then(run, run);
    this.writeChain = resultPromise.then(
      () => undefined,
      () => undefined,
    );
    return resultPromise;
  }

  // ---- Protocol Commands ----

  clearBuffer(): Promise<boolean> {
    return this.enqueuePacket(new Uint8Array([BLE_CMD.CLEAR_BUFFER]));
  }

  async appendCells(
    cells: Uint8Array,
    onProgress?: (sent: number, total: number) => void,
  ): Promise<{ok: boolean; sent: number}> {
    const total = cells.length;
    let offset = 0;

    while (offset < total) {
      const end = Math.min(offset + BLE_PROTOCOL.MAX_APPEND_CELLS, total);
      const slice = cells.subarray(offset, end);
      const packet = new Uint8Array(1 + slice.length);
      packet[0] = BLE_CMD.APPEND_CELLS;
      for (let i = 0; i < slice.length; i++) {
        packet[1 + i] = slice[i] & 0x3f;
      }

      const ok = await this.enqueuePacket(packet);
      if (!ok) {
        return {ok: false, sent: offset};
      }

      offset = end;
      onProgress?.(offset, total);

      if (offset < total) {
        await new Promise((resolve) =>
          setTimeout(resolve, BLE_PROTOCOL.PACKET_DELAY_MS),
        );
      }
    }

    return {ok: true, sent: offset};
  }

  play(): Promise<boolean> {
    return this.enqueuePacket(new Uint8Array([BLE_CMD.PLAY]));
  }

  pause(): Promise<boolean> {
    return this.enqueuePacket(new Uint8Array([BLE_CMD.PAUSE]));
  }

  next(): Promise<boolean> {
    return this.enqueuePacket(new Uint8Array([BLE_CMD.NEXT]));
  }

  prev(): Promise<boolean> {
    return this.enqueuePacket(new Uint8Array([BLE_CMD.PREV]));
  }

  repeatCurrent(): Promise<boolean> {
    return this.enqueuePacket(new Uint8Array([BLE_CMD.REPEAT_CURRENT]));
  }

  stopAndReset(): Promise<boolean> {
    return this.enqueuePacket(new Uint8Array([BLE_CMD.STOP_AND_RESET]));
  }

  setSpeed(speedMs: number): Promise<boolean> {
    const clamped = Math.max(
      BLE_PROTOCOL.MIN_SPEED_MS,
      Math.min(BLE_PROTOCOL.MAX_SPEED_MS, Math.round(speedMs)),
    );
    const highByte = (clamped >> 8) & 0xff;
    const lowByte = clamped & 0xff;
    return this.enqueuePacket(new Uint8Array([BLE_CMD.SET_SPEED, highByte, lowByte]));
  }

  setMode(mode: PlaybackMode): Promise<boolean> {
    const modeByte = mode === 'auto' ? BLE_MODE.AUTO : BLE_MODE.MANUAL;
    return this.enqueuePacket(new Uint8Array([BLE_CMD.SET_MODE, modeByte]));
  }

  testDot(dotNumber: 1 | 2 | 3 | 4 | 5 | 6): Promise<boolean> {
    return this.enqueuePacket(new Uint8Array([BLE_CMD.TEST_DOT, dotNumber]));
  }

  showCell(cellByte: number): Promise<boolean> {
    return this.enqueuePacket(new Uint8Array([BLE_CMD.SHOW_CELL, cellByte & 0x3f]));
  }

  setAngles(
    dotNumber: 1 | 2 | 3 | 4 | 5 | 6,
    upAngle: number,
    downAngle: number,
  ): Promise<boolean> {
    const up = Math.max(0, Math.min(180, Math.round(upAngle)));
    const down = Math.max(0, Math.min(180, Math.round(downAngle)));
    return this.enqueuePacket(
      new Uint8Array([BLE_CMD.SET_ANGLES, dotNumber, up, down]),
    );
  }

  /**
   * Single-cell send workflow:
   * 1. CLEAR_BUFFER (0x10)
   * 2. APPEND_CELLS (0x11) in chunks of up to 18 cell bytes
   * 3. SET_SPEED (0x30) + SET_MODE (0x31)
   * 4. PLAY (0x20) — ESP32 plays the buffer autonomously and sends 0x80 status updates.
   */
  async sendTextAndPlay(
    cells: Uint8Array,
    speedMs: number,
    mode: PlaybackMode,
    onProgress?: (sent: number, total: number) => void,
  ): Promise<{ok: boolean; sent: number}> {
    if (!this.isConnected()) {
      return {ok: false, sent: 0};
    }

    const cleared = await this.clearBuffer();
    if (!cleared) return {ok: false, sent: 0};

    await new Promise((r) => setTimeout(r, BLE_PROTOCOL.PACKET_DELAY_MS));

    const appended = await this.appendCells(cells, onProgress);
    if (!appended.ok) return appended;

    await this.setSpeed(speedMs);
    await this.setMode(mode);
    const played = await this.play();
    return {ok: played, sent: appended.sent};
  }
}

export const bleManager = new BrailleBluetoothManager();
