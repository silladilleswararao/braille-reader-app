import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Camera, ImagePlus, Languages, RotateCcw, Send, Volume2} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {DEFAULT_LANGUAGE_CODE, getLanguageConfig} from '../config/languages';
import {preprocessCanvasForOcr, runOcr} from '../services/ocrService';
import type {LanguageCode} from '../types/app';
import {countWords} from '../utils/text';

export interface ScanScreenHandle {
  capture: () => void;
  retake: () => void;
}

interface ScanScreenProps {
  language: LanguageCode;
  ocrAutoDetect: boolean;
  text: string;
  cameraPermissionExplained: boolean;
  onTextChange: (newText: string, source?: 'scan') => void;
  onToggleAutoDetect: () => void;
  onRequestCameraPermission: (onAllowed: () => void) => void;
  onSpeak: (msg: string) => void;
  onHaptic: (pattern: 'tap' | 'success' | 'error' | 'capture') => void;
  onReadText: () => void;
  onGoToBraille: () => void;
  actionRef: React.MutableRefObject<ScanScreenHandle | null>;
}

export const ScanScreen: React.FC<ScanScreenProps> = ({
  language,
  ocrAutoDetect,
  text,
  cameraPermissionExplained,
  onTextChange,
  onToggleAutoDetect,
  onRequestCameraPermission,
  onSpeak,
  onHaptic,
  onReadText,
  onGoToBraille,
  actionRef,
}) => {
  const {t} = useTranslation();
  const langConfig = getLanguageConfig(language);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [progress, setProgress] = useState(0);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCameraStream = useCallback(async () => {
    setCameraError(null);
    setCapturedPreview(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = t('cameraDeniedError');
      setCameraError(err);
      onSpeak(err);
      onHaptic('error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: {ideal: 'environment'},
          width: {ideal: 1600},
          height: {ideal: 1200},
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      onSpeak(t('cameraReadySpeech'));
    } catch {
      const err = t('cameraDeniedError');
      setCameraError(err);
      onSpeak(err);
      onHaptic('error');
    }
  }, [onHaptic, onSpeak, t]);

  const handleOpenCamera = useCallback(() => {
    if (cameraPermissionExplained) {
      void startCameraStream();
    } else {
      onRequestCameraPermission(() => {
        void startCameraStream();
      });
    }
  }, [cameraPermissionExplained, onRequestCameraPermission, startCameraStream]);

  useEffect(() => {
    handleOpenCamera();
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const processImageForOcr = useCallback(
    async (source: HTMLCanvasElement | File) => {
      setProcessing(true);
      setProgress(5);
      setStatusMessage(t('scanningProgress'));
      onHaptic('capture');
      onSpeak(t('photoTaken'));

      try {
        const result = await runOcr(
          source,
          language,
          ocrAutoDetect,
          (pct, workerStatus) => {
            setProgress(pct);
            if (workerStatus && workerStatus.includes('loading language')) {
              setStatusMessage(
                t('ocrDownloading', {language: langConfig.name}),
              );
            } else {
              setStatusMessage(t('scanningProgress'));
            }
          },
        );

        if (result.usedEnglishFallback) {
          onSpeak(t('ocrFallbackEnglish', {language: langConfig.englishName}));
        }

        if (!result.text) {
          onHaptic('error');
          onSpeak(t('noTextFound'));
        } else {
          onTextChange(result.text, 'scan');
          const words = countWords(result.text);
          onHaptic('success');
          onSpeak(`${t('photoCapturedCount', {words})} ${result.text}`);
        }
      } catch {
        onHaptic('error');
        onSpeak(t('noTextFound'));
      } finally {
        setProcessing(false);
        setProgress(0);
      }
    },
    [langConfig.englishName, langConfig.name, language, ocrAutoDetect, onHaptic, onSpeak, onTextChange, t],
  );

  const handleCapture = useCallback(() => {
    const video = videoRef.current;
    if (!video || !cameraActive || processing) {
      if (!cameraActive && !processing) {
        handleOpenCamera();
      }
      return;
    }

    onSpeak(t('holdSteady'));

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setCapturedPreview(canvas.toDataURL('image/jpeg', 0.85));
    stopCamera();

    preprocessCanvasForOcr(canvas);
    void processImageForOcr(canvas);
  }, [cameraActive, handleOpenCamera, onSpeak, processImageForOcr, processing, stopCamera, t]);

  const handleRetake = useCallback(() => {
    setCapturedPreview(null);
    void startCameraStream();
  }, [startCameraStream]);

  const handleFileSelected = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      stopCamera();
      const url = URL.createObjectURL(file);
      setCapturedPreview(url);
      void processImageForOcr(file);
      e.target.value = '';
    },
    [processImageForOcr, stopCamera],
  );

  useEffect(() => {
    actionRef.current = {
      capture: handleCapture,
      retake: handleRetake,
    };
    return () => {
      actionRef.current = null;
    };
  }, [actionRef, handleCapture, handleRetake]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-5">
      {/* Multi-language OCR Auto-Detect switch (shown when non-English language is active) */}
      {langConfig.code !== DEFAULT_LANGUAGE_CODE && (
        <button
          type="button"
          role="switch"
          aria-checked={ocrAutoDetect}
          onClick={onToggleAutoDetect}
          className="flex min-h-[64px] w-full items-center justify-between rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-left hover:bg-[var(--bg-surface-hover)]"
        >
          <span className="flex items-center gap-3 text-base font-bold text-[var(--text-primary)]">
            <Languages className="h-6 w-6 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span>{t('ocrAutoDetect', {language: langConfig.name})}</span>
          </span>
          <span
            className="font-mono-tabular text-sm font-bold"
            style={{
              color: ocrAutoDetect ? 'var(--accent-bg)' : 'var(--text-muted)',
            }}
          >
            {ocrAutoDetect ? 'ON' : 'OFF'}
          </span>
        </button>
      )}

      {/* Camera / Preview Frame */}
      <section
        aria-label="Camera viewfinder"
        className="overflow-hidden rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <div className="relative aspect-[4/3] w-full bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            aria-label="Live rear camera view"
            className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />

          {!cameraActive && capturedPreview && (
            <img
              src={capturedPreview}
              alt="Captured page preview"
              className="h-full w-full object-contain"
            />
          )}

          {!cameraActive && !capturedPreview && (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <Camera className="h-12 w-12 text-[var(--accent-bg)]" aria-hidden="true" />
              <p className="max-w-md text-base text-[var(--text-secondary)]">
                {cameraError || t('holdSteady')}
              </p>
            </div>
          )}

          {cameraActive && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 rounded-xl border-2 border-dashed border-[var(--accent-bg)]/80"
            />
          )}

          {processing && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 p-6 text-center text-white"
            >
              <p className="text-xl font-bold">{statusMessage || t('scanningProgress')}</p>
              <p className="font-mono-tabular text-2xl font-bold text-[var(--accent-bg)]">
                {progress}%
              </p>
            </div>
          )}
        </div>

        {/* Camera Action Buttons */}
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
          {cameraActive ? (
            <button
              type="button"
              onClick={handleCapture}
              disabled={processing}
              className="flex min-h-[68px] items-center justify-center gap-3 rounded-xl bg-[var(--accent-bg)] px-5 py-4 text-lg font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-bg-hover)] disabled:opacity-60"
            >
              <Camera className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>{t('capturePhotoBtn')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRetake}
              disabled={processing}
              className="flex min-h-[68px] items-center justify-center gap-3 rounded-xl bg-[var(--accent-bg)] px-5 py-4 text-lg font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-bg-hover)] disabled:opacity-60"
            >
              <RotateCcw className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>{capturedPreview ? t('retakeBtn') : t('openCameraBtn')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={processing}
            className="flex min-h-[68px] items-center justify-center gap-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 py-4 text-lg font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)] disabled:opacity-60"
          >
            <ImagePlus className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{t('uploadPhotoBtn')}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelected}
            className="sr-only"
            aria-label={t('uploadPhotoBtn')}
          />
        </div>
      </section>

      {/* Editable OCR Output */}
      <section aria-label={t('extractedTextLabel', {count: countWords(text)})} className="space-y-3">
        <label
          htmlFor="scanned-text-box"
          className="block text-base font-bold text-[var(--text-primary)]"
        >
          {t('extractedTextLabel', {count: countWords(text)})}
        </label>
        <textarea
          id="scanned-text-box"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          rows={5}
          placeholder={t('typePlaceholder')}
          className="w-full rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-input)] p-4 text-lg leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-bg)]"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onReadText}
            className="flex min-h-[64px] items-center justify-center gap-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3 text-lg font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <Volume2 className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{t('readTextBtn')}</span>
          </button>
          <button
            type="button"
            onClick={onGoToBraille}
            className="flex min-h-[64px] items-center justify-center gap-3 rounded-xl bg-[var(--accent-bg)] px-5 py-3 text-lg font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-bg-hover)]"
          >
            <Send className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{t('sendToBrailleBtn')}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
