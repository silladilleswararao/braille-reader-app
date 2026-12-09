import React from 'react';
import {
  Bluetooth,
  BluetoothOff,
  BookOpen,
  Pause,
  Play,
  RotateCcw,
  Send,
  SkipBack,
  SkipForward,
  Sliders,
  Square,
  Volume2,
} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {BrailleDotGrid} from '../components/BrailleDotGrid';
import {getLanguageConfig} from '../config/languages';
import {
  BLE_PROTOCOL,
  type DeviceButtonNotification,
  type DevicePlaybackState,
  type PlaybackMode,
} from '../config/protocol';
import type {BleStatus, BrailleCell, LanguageCode} from '../types/app';

interface BrailleScreenProps {
  language: LanguageCode;
  text: string;
  cells: BrailleCell[];
  brailleTableName: string;
  usedBrailleFallback: boolean;
  activeIndex: number;
  deviceTotal: number | null;
  deviceState: DevicePlaybackState;
  lastDeviceButton: DeviceButtonNotification | null;
  bleStatus: BleStatus;
  deviceName: string | null;
  sendingBulk: boolean;
  sendProgress: number;
  isPlaying: boolean;
  charSpeedMs: number;
  playbackMode: PlaybackMode;
  playbackSpeakAloud: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onSendAndPlay: () => void;
  onSelectCell: (index: number) => void;
  onPlayPause: () => void;
  onRepeat: () => void;
  onStopReset: () => void;
  onPrev: () => void;
  onNext: () => void;
  onChangeMode: (mode: PlaybackMode) => void;
  onChangeSpeedMs: (ms: number) => void;
  onToggleSpeakAloud: () => void;
  onRunSampleDemo: () => void;
  onRunAZDemo: () => void;
  onOpenCalibration: () => void;
  onSwitchToEnglish: () => void;
  onGoToType: () => void;
}

export const BrailleScreen: React.FC<BrailleScreenProps> = ({
  language,
  text,
  cells,
  brailleTableName,
  usedBrailleFallback,
  activeIndex,
  deviceTotal,
  deviceState,
  lastDeviceButton,
  bleStatus,
  deviceName,
  sendingBulk,
  sendProgress,
  isPlaying,
  charSpeedMs,
  playbackMode,
  playbackSpeakAloud,
  onConnect,
  onDisconnect,
  onSendAndPlay,
  onSelectCell,
  onPlayPause,
  onRepeat,
  onStopReset,
  onPrev,
  onNext,
  onChangeMode,
  onChangeSpeedMs,
  onToggleSpeakAloud,
  onRunSampleDemo,
  onRunAZDemo,
  onOpenCalibration,
  onSwitchToEnglish,
  onGoToType,
}) => {
  const {t} = useTranslation();
  const langConfig = getLanguageConfig(language);

  const statusLabel =
    bleStatus === 'connected'
      ? `${t('bleConnected')}${deviceName ? ` · ${deviceName}` : ''}`
      : bleStatus === 'connecting'
        ? t('bleConnecting')
        : bleStatus === 'unsupported'
          ? t('bleUnsupported')
          : t('bleNotConnected');

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-5">
      {/* Missing Braille table fallback notice */}
      {usedBrailleFallback && (
        <section
          role="alert"
          className="rounded-2xl border-2 border-[var(--accent-bg)] bg-[var(--bg-surface)] p-5 space-y-3"
        >
          <p className="text-base font-semibold text-[var(--text-primary)]">
            {t('brailleMissingTable', {language: langConfig.englishName})}
          </p>
          <button
            type="button"
            onClick={onSwitchToEnglish}
            className="min-h-[64px] rounded-xl bg-[var(--accent-bg)] px-5 py-3 text-base font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-bg-hover)]"
          >
            {t('switchToEnglishBtn')}
          </button>
        </section>
      )}

      {/* Hardware Button Press Feed from ESP32 (0x81 notification) */}
      {lastDeviceButton && (
        <section
          role="status"
          aria-live="polite"
          className="rounded-2xl border-2 border-[var(--accent-bg)] bg-[var(--bg-surface)] px-5 py-3.5"
        >
          <p className="text-base font-bold text-[var(--text-primary)]">
            {t('deviceButtonPressed', {button: lastDeviceButton.button})}
          </p>
        </section>
      )}

      {/* Bluetooth Connection & Send-to-Device Card */}
      <section
        aria-label={t('espDeviceHeading')}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {t('espDeviceHeading')}
          </h2>
          <p
            role="status"
            aria-live="polite"
            className="text-base font-bold"
            style={{
              color: bleStatus === 'connected' ? 'var(--accent-bg)' : 'var(--text-secondary)',
            }}
          >
            {t('statusPrefix')}: {statusLabel}
          </p>
        </div>

        <p className="text-sm font-medium text-[var(--text-secondary)]">
          {t('brailleTableActive', {table: brailleTableName})}
        </p>

        {bleStatus === 'unsupported' && (
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            {t('bleUnsupportedSpeech')}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {bleStatus === 'connected' ? (
            <button
              type="button"
              onClick={onDisconnect}
              className="flex min-h-[68px] items-center justify-center gap-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 py-4 text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <BluetoothOff className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>{t('disconnectDeviceBtn')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnect}
              disabled={bleStatus === 'connecting'}
              className="flex min-h-[68px] items-center justify-center gap-3 rounded-xl bg-[var(--accent-bg)] px-5 py-4 text-lg font-extrabold text-[var(--accent-fg)] hover:bg-[var(--accent-bg-hover)] disabled:opacity-60"
            >
              <Bluetooth className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>
                {bleStatus === 'connecting' ? t('bleConnecting') : t('connectDeviceBtn')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onSendAndPlay}
            disabled={sendingBulk || cells.length === 0}
            className="flex min-h-[68px] items-center justify-center gap-3 rounded-xl border-2 border-[var(--accent-bg)] bg-[var(--bg-canvas)] px-5 py-4 text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
          >
            <Send className="h-6 w-6 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span>
              {sendingBulk
                ? t('sendingProgress', {percent: sendProgress})
                : `${t('sendAllBtn')} (${cells.length})`}
            </span>
          </button>
        </div>
      </section>

      {/* Empty state if no text loaded */}
      {cells.length === 0 ? (
        <section className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center space-y-4">
          <p className="text-lg font-semibold text-[var(--text-primary)]">
            {t('noTextForBraille')}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={onGoToType}
              className="min-h-[64px] rounded-xl bg-[var(--accent-bg)] px-6 py-4 text-lg font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-bg-hover)]"
            >
              {t('typeBtn')}
            </button>
            <button
              type="button"
              onClick={onRunSampleDemo}
              className="min-h-[64px] rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-6 py-4 text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              {t('demoSampleBtn')}
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Large Single-Cell 6-Dot Visual & Character X of Y Status */}
          <BrailleDotGrid
            cells={cells}
            activeIndex={activeIndex}
            deviceTotal={deviceTotal}
            deviceState={bleStatus === 'connected' ? deviceState : undefined}
            onSelectCell={onSelectCell}
          />

          {/* Huge Playback Controls */}
          <section
            aria-label={t('playbackTitle')}
            className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                {t('playbackTitle')}
              </h2>

              {/* Auto / Manual mode switch */}
              <div role="group" aria-label={t('playbackModeLabel')} className="flex gap-2">
                <button
                  type="button"
                  aria-pressed={playbackMode === 'auto'}
                  onClick={() => onChangeMode('auto')}
                  className="min-h-[52px] rounded-xl border-2 px-5 py-2 text-base font-bold transition-colors"
                  style={{
                    backgroundColor:
                      playbackMode === 'auto' ? 'var(--accent-bg)' : 'var(--bg-canvas)',
                    color:
                      playbackMode === 'auto' ? 'var(--accent-fg)' : 'var(--text-primary)',
                    borderColor:
                      playbackMode === 'auto' ? 'var(--accent-bg)' : 'var(--border-strong)',
                  }}
                >
                  {t('autoModeBtn')}
                </button>
                <button
                  type="button"
                  aria-pressed={playbackMode === 'manual'}
                  onClick={() => onChangeMode('manual')}
                  className="min-h-[52px] rounded-xl border-2 px-5 py-2 text-base font-bold transition-colors"
                  style={{
                    backgroundColor:
                      playbackMode === 'manual' ? 'var(--accent-bg)' : 'var(--bg-canvas)',
                    color:
                      playbackMode === 'manual' ? 'var(--accent-fg)' : 'var(--text-primary)',
                    borderColor:
                      playbackMode === 'manual' ? 'var(--accent-bg)' : 'var(--border-strong)',
                  }}
                >
                  {t('manualModeBtn')}
                </button>
              </div>
            </div>

            {/* Huge Play / Pause primary CTA */}
            <button
              type="button"
              onClick={onPlayPause}
              aria-pressed={isPlaying}
              className="flex min-h-[84px] w-full items-center justify-center gap-4 rounded-2xl bg-[var(--accent-bg)] px-6 py-5 text-2xl font-extrabold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-bg-hover)]"
            >
              {isPlaying ? (
                <Pause className="h-8 w-8 shrink-0" aria-hidden="true" />
              ) : (
                <Play className="h-8 w-8 shrink-0" aria-hidden="true" />
              )}
              <span>{isPlaying ? t('pauseBtn') : t('playBtn')}</span>
            </button>

            {/* Huge Previous / Next / Repeat / Stop & Reset buttons */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <button
                type="button"
                onClick={onPrev}
                className="flex min-h-[72px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <SkipBack className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{t('prevBtn')}</span>
              </button>

              <button
                type="button"
                onClick={onNext}
                className="flex min-h-[72px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <SkipForward className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{t('nextBtn')}</span>
              </button>

              <button
                type="button"
                onClick={onRepeat}
                className="flex min-h-[72px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <RotateCcw className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{t('repeatBtn')}</span>
              </button>

              <button
                type="button"
                onClick={onStopReset}
                className="flex min-h-[72px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <Square className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{t('stopResetBtn')}</span>
              </button>
            </div>

            {/* Speed slider: 300 ms to 3000 ms per character */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="playback-speed-ms-slider"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  {t('speedLabel')}
                </label>
                <span className="font-mono-tabular text-base font-bold text-[var(--accent-bg)]">
                  {t('msPerChar', {ms: charSpeedMs})}
                </span>
              </div>
              <input
                id="playback-speed-ms-slider"
                type="range"
                min={BLE_PROTOCOL.MIN_SPEED_MS}
                max={BLE_PROTOCOL.MAX_SPEED_MS}
                step={50}
                value={charSpeedMs}
                onChange={(e) => onChangeSpeedMs(parseInt(e.target.value, 10))}
                className="h-10 w-full cursor-pointer accent-[var(--accent-bg)]"
              />
            </div>

            {/* Speak character aloud toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={playbackSpeakAloud}
              onClick={onToggleSpeakAloud}
              className="flex min-h-[64px] w-full items-center justify-between rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3 text-left hover:bg-[var(--bg-surface-hover)]"
            >
              <span className="flex items-center gap-3 text-base font-semibold text-[var(--text-primary)]">
                <Volume2 className="h-6 w-6 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
                <span>{t('speakDuringPlayback')}</span>
              </span>
              <span
                className="text-sm font-bold"
                style={{
                  color: playbackSpeakAloud ? 'var(--accent-bg)' : 'var(--text-muted)',
                }}
              >
                {playbackSpeakAloud ? 'ON' : 'OFF'}
              </span>
            </button>
          </section>

          {/* Source text preview */}
          <section
            aria-label={t('currentTextLabel')}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <p className="text-sm font-semibold text-[var(--text-secondary)]">
              {t('currentTextLabel')}
            </p>
            <p className="mt-1 text-lg font-medium text-[var(--text-primary)] break-words">
              {text}
            </p>
          </section>
        </>
      )}

      {/* Demo Mode & Device Calibration */}
      <section
        aria-label={t('demoAndCalibrateHeading')}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <h2 className="text-xl font-bold text-[var(--text-primary)]">
          {t('demoAndCalibrateHeading')}
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={onRunSampleDemo}
            className="flex min-h-[68px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-base font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <BookOpen className="h-5 w-5 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span>{t('demoSampleBtn')}</span>
          </button>

          <button
            type="button"
            onClick={onRunAZDemo}
            className="flex min-h-[68px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-base font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <BookOpen className="h-5 w-5 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span>{t('demoAZBtn')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCalibration}
            className="flex min-h-[68px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--accent-bg)] bg-[var(--bg-canvas)] px-4 py-3 text-base font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <Sliders className="h-5 w-5 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span>{t('calibrateBtn')}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
