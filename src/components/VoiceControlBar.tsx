import React from 'react';
import {Mic, MicOff, Radio} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {APP_CONFIG} from '../config/app.config';

interface VoiceControlBarProps {
  variant: 'hero' | 'compact';
  isListening: boolean;
  isDictating: boolean;
  continuousListening: boolean;
  speechSupported: boolean;
  interimTranscript: string;
  lastSpoken: string;
  onToggleListen: () => void;
  onToggleContinuous: () => void;
}

export const VoiceControlBar: React.FC<VoiceControlBarProps> = ({
  variant,
  isListening,
  isDictating,
  continuousListening,
  speechSupported,
  interimTranscript,
  lastSpoken,
  onToggleListen,
  onToggleContinuous,
}) => {
  const {t} = useTranslation();
  const buttonLabel = isListening ? t('listeningNow') : t('tapAndSpeak');

  if (variant === 'hero') {
    return (
      <section aria-label="Voice control" className="flex flex-1 flex-col gap-3">
        <button
          type="button"
          onClick={onToggleListen}
          aria-pressed={isListening}
          aria-label={buttonLabel}
          className="flex min-h-[240px] flex-1 flex-col items-center justify-center gap-4 rounded-3xl border-2 px-6 py-8 text-center transition-transform duration-150 active:scale-[0.99]"
          style={{
            backgroundColor: isListening ? 'var(--bg-surface)' : 'var(--accent-bg)',
            color: isListening ? 'var(--text-primary)' : 'var(--accent-fg)',
            borderColor: 'var(--accent-bg)',
          }}
        >
          {isListening ? (
            <MicOff className="h-14 w-14 shrink-0" aria-hidden="true" />
          ) : (
            <Mic className="h-14 w-14 shrink-0" aria-hidden="true" />
          )}
          <span className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {buttonLabel}
          </span>
          {interimTranscript ? (
            <span className="max-w-md text-base font-medium opacity-90">
              “{interimTranscript}”
            </span>
          ) : !speechSupported ? (
            <span className="max-w-md text-sm font-medium opacity-90">
              {t('speechUnsupported')}
            </span>
          ) : (
            <span className="max-w-md text-base font-medium opacity-85">
              {lastSpoken || t('welcome', {appName: APP_CONFIG.APP_NAME})}
            </span>
          )}
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={continuousListening}
          onClick={onToggleContinuous}
          className="flex min-h-[64px] w-full items-center justify-between rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-left transition-colors hover:bg-[var(--bg-surface-hover)]"
        >
          <span className="flex items-center gap-3 text-base font-semibold text-[var(--text-primary)]">
            <Radio className="h-6 w-6 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span>{t('listenContinuously')}</span>
          </span>
          <span
            className="text-sm font-bold"
            style={{
              color: continuousListening ? 'var(--accent-bg)' : 'var(--text-muted)',
            }}
          >
            {continuousListening ? 'ON' : 'OFF'}
          </span>
        </button>
      </section>
    );
  }

  return (
    <div className="sticky bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 px-4 py-3 backdrop-blur-sm">
      <div className="mx-auto flex max-w-4xl items-center gap-3">
        <button
          type="button"
          onClick={onToggleListen}
          aria-pressed={isListening}
          aria-label={buttonLabel}
          className="flex min-h-[64px] flex-1 items-center justify-center gap-3 rounded-2xl border-2 px-5 py-3 text-lg font-bold transition-transform duration-150 active:scale-[0.99]"
          style={{
            backgroundColor: isListening ? 'var(--bg-surface)' : 'var(--accent-bg)',
            color: isListening ? 'var(--text-primary)' : 'var(--accent-fg)',
            borderColor: 'var(--accent-bg)',
          }}
        >
          {isListening ? (
            <MicOff className="h-6 w-6 shrink-0" aria-hidden="true" />
          ) : (
            <Mic className="h-6 w-6 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">
            {isDictating
              ? `${t('listeningNow')} (${t('stopDictationBtn')})`
              : interimTranscript
                ? `“${interimTranscript}”`
                : buttonLabel}
          </span>
        </button>
      </div>
    </div>
  );
};
