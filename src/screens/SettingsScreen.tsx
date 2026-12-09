import React, {useState} from 'react';
import {
  ChevronRight,
  Download,
  Globe,
  RefreshCw,
  Sliders,
  Smartphone,
  Vibrate,
  Volume2,
} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {APP_CONFIG} from '../config/app.config';
import {getLanguageConfig} from '../config/languages';
import type {AppSettings, TextSizeId, ThemeId} from '../types/app';

interface SettingsScreenProps {
  settings: AppSettings;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  checkingUpdate: boolean;
  updateStatus: 'idle' | 'up-to-date' | 'update-ready';
  onOpenLanguageScreen: () => void;
  onOpenCalibration: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>, announcement?: string) => void;
  onInstallApp: () => void;
  onCheckUpdates: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  isInstallable,
  isInstalled,
  isIOS,
  checkingUpdate,
  updateStatus,
  onOpenLanguageScreen,
  onOpenCalibration,
  onUpdateSettings,
  onInstallApp,
  onCheckUpdates,
}) => {
  const {t} = useTranslation();
  const [showIosSteps, setShowIosSteps] = useState(false);
  const currentLangConfig = getLanguageConfig(settings.language);

  const handleTextSize = (textSize: TextSizeId) => {
    const label =
      textSize === 'large'
        ? t('sizeLarge')
        : textSize === 'xlarge'
          ? t('sizeXLarge')
          : t('sizeNormal');
    onUpdateSettings({textSize}, t('textSizeChanged', {size: label}));
  };

  const handleTheme = (theme: ThemeId) => {
    const label =
      theme === 'black-yellow'
        ? t('themeBlackYellow')
        : theme === 'white-blue'
          ? t('themeWhiteBlue')
          : t('themeCalm');
    onUpdateSettings({theme}, t('themeChanged', {theme: label}));
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-5">
      {/* Language Selector opening dedicated Language screen */}
      <section
        aria-label={t('languageLabel')}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          {t('languageLabel')}
        </h2>

        <button
          type="button"
          onClick={onOpenLanguageScreen}
          className="flex min-h-[72px] w-full items-center justify-between gap-4 rounded-xl border-2 border-[var(--accent-bg)] bg-[var(--bg-canvas)] px-5 py-4 text-left transition-colors hover:bg-[var(--bg-surface-hover)]"
        >
          <span className="flex items-center gap-4 min-w-0">
            <Globe className="h-7 w-7 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-xl font-extrabold text-[var(--text-primary)]">
                {currentLangConfig.name}
              </span>
              <span className="block text-sm text-[var(--text-secondary)]">
                {t('changeLanguageBtn')}
                {currentLangConfig.name !== currentLangConfig.englishName
                  ? ` · ${currentLangConfig.englishName}`
                  : ''}
              </span>
            </span>
          </span>
          <ChevronRight className="h-6 w-6 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
        </button>
      </section>

      {/* Single-Cell Device Calibration */}
      <section
        aria-label={t('calibrateTitle')}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          {t('calibrateTitle')}
        </h2>

        <button
          type="button"
          onClick={onOpenCalibration}
          className="flex min-h-[72px] w-full items-center justify-between gap-4 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 py-4 text-left transition-colors hover:bg-[var(--bg-surface-hover)]"
        >
          <span className="flex items-center gap-4 min-w-0">
            <Sliders className="h-7 w-7 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-xl font-extrabold text-[var(--text-primary)]">
                {t('calibrateBtn')}
              </span>
              <span className="block text-sm text-[var(--text-secondary)]">
                {t('testDotsHeading')}
              </span>
            </span>
          </span>
          <ChevronRight className="h-6 w-6 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
        </button>
      </section>

      {/* Speech & Voice Controls */}
      <section
        aria-label={t('voiceFeedbackLabel')}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5"
      >
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          {t('voiceFeedbackLabel')}
        </h2>

        <button
          type="button"
          role="switch"
          aria-checked={settings.voiceEnabled}
          onClick={() =>
            onUpdateSettings(
              {voiceEnabled: !settings.voiceEnabled},
              !settings.voiceEnabled ? t('voiceOnSpeech') : undefined,
            )
          }
          className="flex min-h-[64px] w-full items-center justify-between rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3 text-left"
        >
          <span className="flex items-center gap-3 text-base font-bold text-[var(--text-primary)]">
            <Volume2 className="h-6 w-6 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span>{t('voiceFeedbackLabel')}</span>
          </span>
          <span className="font-mono-tabular text-base font-bold text-[var(--accent-bg)]">
            {settings.voiceEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={settings.continuousListening}
          onClick={() =>
            onUpdateSettings(
              {continuousListening: !settings.continuousListening},
              !settings.continuousListening ? t('continuousOn') : t('continuousOff'),
            )
          }
          className="flex min-h-[64px] w-full items-center justify-between rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3 text-left"
        >
          <span className="text-base font-bold text-[var(--text-primary)]">
            {t('listenContinuously')}
          </span>
          <span className="font-mono-tabular text-base font-bold text-[var(--accent-bg)]">
            {settings.continuousListening ? 'ON' : 'OFF'}
          </span>
        </button>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="speech-rate-slider"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              {t('speechSpeedLabel')}
            </label>
            <span className="font-mono-tabular text-base font-bold text-[var(--accent-bg)]">
              {settings.speechRate.toFixed(2)}x
            </span>
          </div>
          <input
            id="speech-rate-slider"
            type="range"
            min={0.6}
            max={1.6}
            step={0.05}
            value={settings.speechRate}
            onChange={(e) =>
              onUpdateSettings({speechRate: parseFloat(e.target.value)})
            }
            className="h-10 w-full cursor-pointer accent-[var(--accent-bg)]"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="speech-volume-slider"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              {t('speechVolumeLabel')}
            </label>
            <span className="font-mono-tabular text-base font-bold text-[var(--accent-bg)]">
              {Math.round(settings.speechVolume * 100)}%
            </span>
          </div>
          <input
            id="speech-volume-slider"
            type="range"
            min={0.2}
            max={1.0}
            step={0.1}
            value={settings.speechVolume}
            onChange={(e) =>
              onUpdateSettings({speechVolume: parseFloat(e.target.value)})
            }
            className="h-10 w-full cursor-pointer accent-[var(--accent-bg)]"
          />
        </div>
      </section>

      {/* Display & High-Contrast Themes */}
      <section
        aria-label={t('themeLabel')}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5"
      >
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {t('textSizeLabel')}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                ['normal', t('sizeNormal')],
                ['large', t('sizeLarge')],
                ['xlarge', t('sizeXLarge')],
              ] as const
            ).map(([id, label]) => {
              const active = settings.textSize === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleTextSize(id)}
                  className="min-h-[64px] rounded-xl border-2 px-4 py-3 text-base font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-bg)' : 'var(--bg-canvas)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                    borderColor: active ? 'var(--accent-bg)' : 'var(--border-strong)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {t('themeLabel')}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                ['calm', t('themeCalm')],
                ['black-yellow', t('themeBlackYellow')],
                ['white-blue', t('themeWhiteBlue')],
              ] as const
            ).map(([id, label]) => {
              const active = settings.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleTheme(id)}
                  className="min-h-[64px] rounded-xl border-2 px-4 py-3 text-base font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-bg)' : 'var(--bg-canvas)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                    borderColor: active ? 'var(--accent-bg)' : 'var(--border-strong)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.vibrationEnabled}
          onClick={() =>
            onUpdateSettings(
              {vibrationEnabled: !settings.vibrationEnabled},
              !settings.vibrationEnabled
                ? t('vibrationOnSpeech')
                : t('vibrationOffSpeech'),
            )
          }
          className="flex min-h-[64px] w-full items-center justify-between rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3 text-left"
        >
          <span className="flex items-center gap-3 text-base font-bold text-[var(--text-primary)]">
            <Vibrate className="h-6 w-6 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span>{t('vibrationLabel')}</span>
          </span>
          <span className="font-mono-tabular text-base font-bold text-[var(--accent-bg)]">
            {settings.vibrationEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </section>

      {/* Install PWA, Auto-Update, and About */}
      <section
        aria-label={t('aboutHeading', {appName: APP_CONFIG.APP_NAME})}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {t('aboutHeading', {appName: APP_CONFIG.APP_NAME})}
          </h2>
          <p className="mt-1 text-base text-[var(--text-secondary)]">
            {APP_CONFIG.TAGLINE}
          </p>
          <p className="mt-2 font-mono-tabular text-sm font-semibold text-[var(--text-muted)]">
            {t('versionLabel')} {APP_CONFIG.APP_VERSION}
            {updateStatus === 'update-ready'
              ? ` · ${t('updateFound')}`
              : updateStatus === 'up-to-date'
                ? ` · ${t('upToDate')}`
                : ''}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!isInstalled && (
            <button
              type="button"
              onClick={() => {
                if (isIOS && !isInstallable) {
                  setShowIosSteps(true);
                }
                onInstallApp();
              }}
              className="flex min-h-[64px] items-center justify-center gap-3 rounded-xl bg-[var(--accent-bg)] px-5 py-4 text-lg font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-bg-hover)]"
            >
              {isIOS && !isInstallable ? (
                <Smartphone className="h-6 w-6 shrink-0" aria-hidden="true" />
              ) : (
                <Download className="h-6 w-6 shrink-0" aria-hidden="true" />
              )}
              <span>{t('installAppBtn', {appName: APP_CONFIG.APP_NAME})}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCheckUpdates}
            disabled={checkingUpdate}
            className="flex min-h-[64px] items-center justify-center gap-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 py-4 text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-6 w-6 shrink-0 ${checkingUpdate ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {checkingUpdate ? t('checkingUpdates') : t('checkUpdatesBtn')}
            </span>
          </button>
        </div>

        {showIosSteps && (
          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-sm leading-relaxed text-[var(--text-secondary)]">
            {t('installIosGuide')}
          </div>
        )}
      </section>
    </div>
  );
};
