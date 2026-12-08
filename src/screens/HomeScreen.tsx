import React from 'react';
import {Bluetooth, Camera, Type} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {VoiceControlBar} from '../components/VoiceControlBar';
import type {BleStatus, ScreenId} from '../types/app';

interface HomeScreenProps {
  bleStatus: BleStatus;
  hasText: boolean;
  isListening: boolean;
  continuousListening: boolean;
  speechSupported: boolean;
  interimTranscript: string;
  lastSpoken: string;
  onNavigate: (screen: ScreenId) => void;
  onToggleListen: () => void;
  onToggleContinuous: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  bleStatus,
  hasText,
  isListening,
  continuousListening,
  speechSupported,
  interimTranscript,
  lastSpoken,
  onNavigate,
  onToggleListen,
  onToggleContinuous,
}) => {
  const {t} = useTranslation();

  const bleText =
    bleStatus === 'connected'
      ? t('bleConnected')
      : bleStatus === 'connecting'
        ? t('bleConnecting')
        : bleStatus === 'unsupported'
          ? t('bleUnsupported')
          : t('bleNotConnected');

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pb-5 pt-4 lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-8 lg:px-8 lg:py-8">
      {/* Strictly 3 big action buttons on Home */}
      <section aria-label="Main actions" className="flex flex-col gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('scan')}
          className="flex min-h-[84px] w-full items-center gap-5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4 text-left transition-colors hover:border-[var(--accent-bg)] hover:bg-[var(--bg-surface-hover)]"
        >
          <Camera className="h-9 w-9 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-xl font-bold text-[var(--text-primary)]">
              {t('scanBtn')}
            </span>
            <span className="mt-0.5 block text-sm text-[var(--text-secondary)]">
              {t('scanSub')}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('type')}
          className="flex min-h-[84px] w-full items-center gap-5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4 text-left transition-colors hover:border-[var(--accent-bg)] hover:bg-[var(--bg-surface-hover)]"
        >
          <Type className="h-9 w-9 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-xl font-bold text-[var(--text-primary)]">
              {t('typeBtn')}
            </span>
            <span className="mt-0.5 block text-sm text-[var(--text-secondary)]">
              {t('typeSub')}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('braille')}
          className="flex min-h-[84px] w-full items-center gap-5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4 text-left transition-colors hover:border-[var(--accent-bg)] hover:bg-[var(--bg-surface-hover)]"
        >
          <Bluetooth className="h-9 w-9 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-xl font-bold text-[var(--text-primary)]">
              {t('sendBtn')}
            </span>
            <span className="mt-0.5 block text-sm text-[var(--text-secondary)]">
              {bleText}
              {hasText ? ` · ${t('textReady')}` : ''}
            </span>
          </span>
        </button>
      </section>

      <VoiceControlBar
        variant="hero"
        isListening={isListening}
        isDictating={false}
        continuousListening={continuousListening}
        speechSupported={speechSupported}
        interimTranscript={interimTranscript}
        lastSpoken={lastSpoken}
        onToggleListen={onToggleListen}
        onToggleContinuous={onToggleContinuous}
      />
    </div>
  );
};
