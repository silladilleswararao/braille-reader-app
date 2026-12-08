import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Download,
  HelpCircle,
  History as HistoryIcon,
  Settings,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {
  cellsToByteArray,
  convertTextToBraille,
  findWordBoundaryIndex,
} from './braille/brailleEngine';
import {PermissionDialog} from './components/PermissionDialog';
import {VoiceControlBar} from './components/VoiceControlBar';
import {APP_CONFIG} from './config/app.config';
import {
  DEFAULT_LANGUAGE_CODE,
  getLanguageConfig,
  normalizeLanguageCode,
} from './config/languages';
import {usePWAInstall} from './hooks/usePWAInstall';
import {usePWAUpdate} from './hooks/usePWAUpdate';
import i18n from './i18n';
import {BrailleScreen} from './screens/BrailleScreen';
import {HistoryScreen} from './screens/HistoryScreen';
import {HomeScreen} from './screens/HomeScreen';
import {LanguageScreen} from './screens/LanguageScreen';
import {ScanScreen, type ScanScreenHandle} from './screens/ScanScreen';
import {SettingsScreen} from './screens/SettingsScreen';
import {TypeScreen} from './screens/TypeScreen';
import {bleManager} from './services/bluetoothService';
import {triggerHaptic, type HapticPattern} from './services/haptics';
import {
  deleteHistoryEntry,
  loadHistory,
  saveHistoryEntry,
} from './services/historyService';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  isVoiceInstalledForLanguage,
  speakText,
  stopSpeaking,
  VoiceRecognizer,
} from './services/speechService';
import {parseVoiceCommand} from './services/voiceCommandParser';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BleStatus,
  type HistoryEntry,
  type LanguageCode,
  type ScreenId,
  type StepUnit,
} from './types/app';
import {countWords} from './utils/text';

const SETTINGS_STORAGE_KEY = 'sparsha_settings_v1';
const LANGUAGE_CHOSEN_KEY = 'sparsha_language_chosen_v1';
const PERMISSION_EXPLAINED_KEY = 'sparsha_permissions_explained_v1';

function loadSavedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      language: normalizeLanguageCode(parsed.language),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadPermissionFlags(): {mic: boolean; camera: boolean} {
  try {
    const raw = localStorage.getItem(PERMISSION_EXPLAINED_KEY);
    if (!raw) return {mic: false, camera: false};
    const parsed = JSON.parse(raw) as Partial<{mic: boolean; camera: boolean}>;
    return {mic: Boolean(parsed.mic), camera: Boolean(parsed.camera)};
  } catch {
    return {mic: false, camera: false};
  }
}

export default function App() {
  const {t} = useTranslation();

  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings);
  const [screen, setScreen] = useState<ScreenId>('home');
  const [, setScreenHistory] = useState<ScreenId[]>([]);
  const [activeText, setActiveText] = useState<string>('');
  const [historyItems, setHistoryItems] = useState<HistoryEntry[]>([]);

  // Voice & live region state
  const [isListening, setIsListening] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastSpoken, setLastSpoken] = useState('');
  const [assertiveAnnouncement, setAssertiveAnnouncement] = useState('');
  const [missingVoiceLang, setMissingVoiceLang] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  // Bluetooth & Playback state
  const [bleStatus, setBleStatus] = useState<BleStatus>(bleManager.getStatus().status);
  const [deviceName, setDeviceName] = useState<string | null>(bleManager.getStatus().deviceName);
  const [sendingBulk, setSendingBulk] = useState(false);
  const [sendProgress, setSendProgress] = useState(0);
  const [activeCellIndex, setActiveCellIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [stepUnit, setStepUnit] = useState<StepUnit>('cell');

  // Permission pre-explanation dialog state
  const [permFlags, setPermFlags] = useState(loadPermissionFlags);
  const [permDialog, setPermDialog] = useState<{
    kind: 'mic' | 'camera';
    onAllowed: () => void;
  } | null>(null);

  const recognizerRef = useRef<VoiceRecognizer | null>(null);
  const scanActionRef = useRef<ScanScreenHandle | null>(null);
  const isSpeakingRef = useRef(false);
  const settingsRef = useRef(settings);
  const screenRef = useRef(screen);
  const textRef = useRef(activeText);
  const isDictatingRef = useRef(isDictating);
  const historyRef = useRef(historyItems);
  const activeCellRef = useRef(activeCellIndex);
  const bleStatusRef = useRef(bleStatus);
  const stepUnitRef = useRef(stepUnit);
  const playbackTimerRef = useRef<number | null>(null);
  const welcomedRef = useRef(false);
  const updateAnnouncedRef = useRef(false);

  settingsRef.current = settings;
  screenRef.current = screen;
  textRef.current = activeText;
  isDictatingRef.current = isDictating;
  historyRef.current = historyItems;
  activeCellRef.current = activeCellIndex;
  bleStatusRef.current = bleStatus;
  stepUnitRef.current = stepUnit;

  const speechSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const brailleResult = useMemo(
    () => convertTextToBraille(activeText, settings.language),
    [activeText, settings.language],
  );
  const brailleCells = brailleResult.cells;
  const brailleCellsRef = useRef(brailleCells);
  brailleCellsRef.current = brailleCells;

  const {isInstallable, isInstalled, isIOS, promptInstall} = usePWAInstall();

  const haptic = useCallback((pattern: HapticPattern) => {
    triggerHaptic(pattern, settingsRef.current.vibrationEnabled);
  }, []);

  const startCommandRecognitionRef = useRef<() => void>(() => {});

  const speak = useCallback(
    (
      message: string,
      opts?: {assertive?: boolean; force?: boolean; languageOverride?: LanguageCode},
    ) => {
      if (!message.trim()) return;
      setLastSpoken(message);
      if (opts?.assertive) {
        setAssertiveAnnouncement(message);
      }

      const cur = settingsRef.current;
      const shouldSpeak = opts?.force ? true : cur.voiceEnabled;
      if (!shouldSpeak) return;

      // Pause recognition while TTS is speaking so the mic does not trigger itself
      if (recognizerRef.current?.isListening() && !isDictatingRef.current) {
        recognizerRef.current.stop();
        setIsListening(false);
      }

      isSpeakingRef.current = true;
      speakText(message, {
        language: opts?.languageOverride ?? cur.language,
        rate: cur.speechRate,
        volume: cur.speechVolume,
        enabled: true,
        onEnd: () => {
          isSpeakingRef.current = false;
          if (
            settingsRef.current.continuousListening &&
            !isDictatingRef.current &&
            isSpeechRecognitionSupported()
          ) {
            window.setTimeout(() => {
              if (
                settingsRef.current.continuousListening &&
                !isSpeakingRef.current &&
                !isDictatingRef.current
              ) {
                startCommandRecognitionRef.current();
              }
            }, 250);
          }
        },
      });
    },
    [],
  );

  // Sync i18next, document attributes, and localStorage whenever settings change
  useEffect(() => {
    const langCfg = getLanguageConfig(settings.language);
    if (i18n.language !== langCfg.code) {
      void i18n.changeLanguage(langCfg.code);
    }
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.setAttribute('data-text-size', settings.textSize);
    document.documentElement.lang = langCfg.bcp47;
    document.title = APP_CONFIG.APP_NAME;

    const voiceInstalled = isVoiceInstalledForLanguage(langCfg.code);
    setMissingVoiceLang(voiceInstalled ? null : langCfg.englishName);

    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Re-check installed voices once browser finishes async voice list load
  useEffect(() => {
    if (!isSpeechSynthesisSupported()) return;
    const handleVoicesChanged = () => {
      const cfg = getLanguageConfig(settingsRef.current.language);
      const installed = isVoiceInstalledForLanguage(cfg.code);
      setMissingVoiceLang(installed ? null : cfg.englishName);
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', handleVoicesChanged);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', handleVoicesChanged);
    };
  }, []);

  const handleUpdatedLaunch = useCallback(() => {
    updateAnnouncedRef.current = true;
    const tr = i18n.getFixedT(settingsRef.current.language);
    speak(
      `${tr('updatedToast')} ${tr('welcome', {appName: APP_CONFIG.APP_NAME})}`,
    );
  }, [speak]);

  const {checking: checkingUpdate, updateStatus, checkForUpdates} =
    usePWAUpdate(handleUpdatedLaunch);

  // Online / Offline listener
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      speak(i18n.t('offlineNotice'));
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [speak]);

  // Load saved history (localStorage + optional Supabase)
  useEffect(() => {
    void loadHistory().then(setHistoryItems);
  }, []);

  // First launch speaks English language prompt; returning launches speak welcome in chosen language
  useEffect(() => {
    if (welcomedRef.current) return;
    welcomedRef.current = true;
    const timer = window.setTimeout(() => {
      if (updateAnnouncedRef.current) return;
      const hasChosenLanguage = localStorage.getItem(LANGUAGE_CHOSEN_KEY) === '1';
      if (!hasChosenLanguage) {
        const enT = i18n.getFixedT(DEFAULT_LANGUAGE_CODE);
        speak(enT('firstLaunchPrompt', {appName: APP_CONFIG.APP_NAME}), {
          languageOverride: DEFAULT_LANGUAGE_CODE,
        });
      } else {
        const tr = i18n.getFixedT(settingsRef.current.language);
        speak(tr('welcome', {appName: APP_CONFIG.APP_NAME}));
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [speak]);

  // Listen for Bluetooth status changes and unexpected disconnects
  useEffect(() => {
    bleManager.setListener({
      onStatusChange: (status, name) => {
        setBleStatus(status);
        setDeviceName(name);
      },
      onUnexpectedDisconnect: () => {
        haptic('error');
        setIsPlaying(false);
        speak(i18n.t('bleDisconnectedSpeech'), {assertive: true});
      },
    });
    return () => {
      bleManager.setListener(null);
    };
  }, [haptic, speak]);

  // Keep active cell index within bounds
  useEffect(() => {
    setActiveCellIndex((prev) =>
      brailleCells.length === 0 ? 0 : Math.min(prev, brailleCells.length - 1),
    );
    if (brailleCells.length === 0) {
      setIsPlaying(false);
    }
  }, [brailleCells.length]);

  const changeLanguage = useCallback(
    (targetCode: LanguageCode) => {
      const langCfg = getLanguageConfig(targetCode);
      localStorage.setItem(LANGUAGE_CHOSEN_KEY, '1');
      void i18n.changeLanguage(langCfg.code);
      setSettings((prev) => ({...prev, language: langCfg.code}));
      haptic('success');

      const voiceAvailable = isVoiceInstalledForLanguage(langCfg.code);
      if (!voiceAvailable && langCfg.code !== DEFAULT_LANGUAGE_CODE) {
        setMissingVoiceLang(langCfg.englishName);
        const enT = i18n.getFixedT(DEFAULT_LANGUAGE_CODE);
        speak(enT('noVoiceInstalled', {language: langCfg.englishName}), {
          assertive: true,
          languageOverride: DEFAULT_LANGUAGE_CODE,
        });
      } else {
        setMissingVoiceLang(null);
        const targetT = i18n.getFixedT(langCfg.code);
        speak(targetT('languageChanged'), {languageOverride: langCfg.code});
      }
    },
    [haptic, speak],
  );

  const markPermissionExplained = useCallback((kind: 'mic' | 'camera') => {
    setPermFlags((prev) => {
      const next = {...prev, [kind]: true};
      try {
        localStorage.setItem(PERMISSION_EXPLAINED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const requestCameraPermission = useCallback(
    (onAllowed: () => void) => {
      speak(i18n.t('cameraPermissionPrompt', {appName: APP_CONFIG.APP_NAME}));
      setPermDialog({
        kind: 'camera',
        onAllowed: () => {
          markPermissionExplained('camera');
          setPermDialog(null);
          onAllowed();
        },
      });
    },
    [markPermissionExplained, speak],
  );

  const navigateTo = useCallback(
    (target: ScreenId, announcement?: string) => {
      if (target !== 'braille') {
        setIsPlaying(false);
      }
      if (target !== 'type' && isDictatingRef.current) {
        recognizerRef.current?.stop();
        setIsDictating(false);
        setIsListening(false);
      }

      setScreen((current) => {
        if (current !== target) {
          setScreenHistory((hist) => [...hist.slice(-8), current]);
        }
        return target;
      });

      haptic('tap');
      const tr = i18n.getFixedT(settingsRef.current.language);
      let spoken = announcement ?? tr(`nav.${target}`);
      if (target === 'braille' && !announcement) {
        const res = convertTextToBraille(textRef.current, settingsRef.current.language);
        if (res.usedFallback) {
          const langCfg = getLanguageConfig(settingsRef.current.language);
          spoken = `${spoken} ${tr('brailleMissingTable', {language: langCfg.englishName})}`;
        }
      }
      speak(spoken);
    },
    [haptic, speak],
  );

  const navigateBack = useCallback(() => {
    setScreenHistory((prev) => {
      const nextHist = [...prev];
      const previous = nextHist.pop() ?? 'home';
      setScreen(previous);
      setIsPlaying(false);
      haptic('tap');
      const tr = i18n.getFixedT(settingsRef.current.language);
      speak(tr('nav.returned', {screen: previous}));
      return nextHist;
    });
  }, [haptic, speak]);

  const persistText = useCallback(
    async (value: string, source: HistoryEntry['source']) => {
      const updated = await saveHistoryEntry(
        value,
        settingsRef.current.language,
        source,
      );
      setHistoryItems(updated);
    },
    [],
  );

  const handleTextChange = useCallback(
    (value: string, source?: 'scan') => {
      setActiveText(value);
      if (source === 'scan' && value.trim()) {
        void persistText(value, 'scan');
      }
    },
    [persistText],
  );

  const handlePaste = useCallback(async () => {
    const tr = i18n.getFixedT(settingsRef.current.language);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        haptic('error');
        speak(tr('clipboardDenied'), {assertive: true});
        return;
      }
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        haptic('error');
        speak(tr('clipboardEmpty'));
        return;
      }
      setActiveText(clip);
      void persistText(clip, 'paste');
      haptic('success');
      speak(tr('pastedCount', {words: countWords(clip)}));
    } catch {
      haptic('error');
      speak(tr('clipboardDenied'), {assertive: true});
    }
  }, [haptic, persistText, speak]);

  const handleClearText = useCallback(() => {
    setActiveText('');
    setActiveCellIndex(0);
    setIsPlaying(false);
    haptic('tap');
    speak(i18n.t('textCleared'));
  }, [haptic, speak]);

  const handleReadText = useCallback(() => {
    const current = textRef.current.trim();
    if (!current) {
      haptic('error');
      speak(i18n.t('noTextToRead'));
      return;
    }
    haptic('tap');
    speak(current);
  }, [haptic, speak]);

  const handleConnectBle = useCallback(async () => {
    const tr = i18n.getFixedT(settingsRef.current.language);
    const result = await bleManager.connect();
    if (result.ok) {
      haptic('success');
      speak(tr('bleConnectedSpeech'));
    } else if (result.error === 'unsupported') {
      haptic('error');
      speak(tr('bleUnsupportedSpeech'), {assertive: true});
    } else {
      haptic('error');
      speak(tr('bleOffError'), {assertive: true});
    }
  }, [haptic, speak]);

  const handleDisconnectBle = useCallback(() => {
    bleManager.disconnect();
    setIsPlaying(false);
    haptic('tap');
    speak(i18n.t('bleDisconnectedSpeech'));
  }, [haptic, speak]);

  const handleSendAllToBraille = useCallback(async () => {
    const tr = i18n.getFixedT(settingsRef.current.language);
    const currentText = textRef.current.trim();
    const cells = brailleCellsRef.current;

    if (!currentText || cells.length === 0) {
      haptic('error');
      speak(tr('noTextForBraille'));
      return;
    }

    void persistText(currentText, 'type');

    if (bleStatusRef.current === 'unsupported') {
      haptic('error');
      speak(tr('bleUnsupportedSpeech'), {assertive: true});
      return;
    }

    if (bleStatusRef.current !== 'connected') {
      haptic('tap');
      speak(tr('brailleReadyNotConnected', {cells: cells.length}));
      return;
    }

    setSendingBulk(true);
    setSendProgress(0);
    const payload = cellsToByteArray(cells);
    const res = await bleManager.sendBytes(payload, (sent, total) => {
      setSendProgress(Math.round((sent / Math.max(1, total)) * 100));
    });
    setSendingBulk(false);

    if (res.ok) {
      haptic('success');
      speak(tr('sentCellsCount', {cells: res.sent}));
    } else {
      haptic('error');
      speak(tr('bleOffError'), {assertive: true});
    }
  }, [haptic, persistText, speak]);

  const outputCellAt = useCallback(
    (index: number, speakCell: boolean) => {
      const cells = brailleCellsRef.current;
      if (cells.length === 0) return;
      const clamped = Math.max(0, Math.min(index, cells.length - 1));
      setActiveCellIndex(clamped);
      const cell = cells[clamped];

      if (bleStatusRef.current === 'connected') {
        void bleManager.sendSingleCell(cell.byte);
      }
      haptic('cell');

      if (speakCell) {
        const spokenLabel =
          stepUnitRef.current === 'word' && cell.wordText.trim()
            ? cell.wordText
            : cell.label;
        speakText(spokenLabel, {
          language: settingsRef.current.language,
          rate: Math.min(1.5, settingsRef.current.speechRate + 0.1),
          volume: settingsRef.current.speechVolume,
          enabled: settingsRef.current.voiceEnabled,
        });
      }
    },
    [haptic],
  );

  // Playback loop sending 1-byte cells at settings.playbackSpeed
  useEffect(() => {
    if (!isPlaying) {
      if (playbackTimerRef.current !== null) {
        window.clearInterval(playbackTimerRef.current);
        playbackTimerRef.current = null;
      }
      return;
    }

    const cells = brailleCellsRef.current;
    if (cells.length === 0) {
      setIsPlaying(false);
      return;
    }

    outputCellAt(activeCellRef.current, settingsRef.current.playbackSpeakAloud);

    const intervalMs = Math.max(250, Math.round(1000 / Math.max(0.3, settings.playbackSpeed)));

    playbackTimerRef.current = window.setInterval(() => {
      const list = brailleCellsRef.current;
      const nextIdx = activeCellRef.current + 1;
      if (nextIdx >= list.length) {
        setIsPlaying(false);
        haptic('success');
        speak(i18n.t('playbackFinished'));
        return;
      }
      outputCellAt(nextIdx, settingsRef.current.playbackSpeakAloud);
    }, intervalMs);

    return () => {
      if (playbackTimerRef.current !== null) {
        window.clearInterval(playbackTimerRef.current);
        playbackTimerRef.current = null;
      }
    };
  }, [haptic, isPlaying, outputCellAt, settings.playbackSpeed, speak]);

  const handlePlayPause = useCallback(() => {
    if (brailleCellsRef.current.length === 0) {
      haptic('error');
      speak(i18n.t('noTextForBraille'));
      return;
    }
    setIsPlaying((prev) => {
      const next = !prev;
      if (next && activeCellRef.current >= brailleCellsRef.current.length - 1) {
        setActiveCellIndex(0);
      }
      haptic('tap');
      if (!next) {
        speak(i18n.t('pausedSpeech'));
      }
      return next;
    });
  }, [haptic, speak]);

  const handleRepeat = useCallback(() => {
    if (brailleCellsRef.current.length === 0) {
      haptic('error');
      speak(i18n.t('noTextForBraille'));
      return;
    }
    setActiveCellIndex(0);
    setIsPlaying(true);
    haptic('tap');
  }, [haptic, speak]);

  const handleStep = useCallback(
    (direction: 'next' | 'previous') => {
      const cells = brailleCellsRef.current;
      if (cells.length === 0) return;
      setIsPlaying(false);

      const nextIndex =
        stepUnitRef.current === 'word'
          ? findWordBoundaryIndex(cells, activeCellRef.current, direction)
          : direction === 'next'
            ? Math.min(cells.length - 1, activeCellRef.current + 1)
            : Math.max(0, activeCellRef.current - 1);

      outputCellAt(nextIndex, true);
    },
    [outputCellAt],
  );

  const handleInstallApp = useCallback(async () => {
    const tr = i18n.getFixedT(settingsRef.current.language);
    speak(tr('installSpokenInfo', {appName: APP_CONFIG.APP_NAME}));
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      haptic('success');
      speak(tr('installAccepted', {appName: APP_CONFIG.APP_NAME}));
    } else if (outcome === 'ios') {
      speak(tr('installIosGuide'));
    } else if (outcome === 'unavailable') {
      speak(tr('installUnavailable', {appName: APP_CONFIG.APP_NAME}));
    }
  }, [haptic, promptInstall, speak]);

  const handleCheckUpdates = useCallback(async () => {
    const tr = i18n.getFixedT(settingsRef.current.language);
    speak(tr('checkingUpdates'));
    const res = await checkForUpdates();
    if (res === 'update-ready') {
      haptic('success');
      speak(tr('updateFound'));
    } else {
      haptic('tap');
      speak(tr('upToDate'));
    }
  }, [checkForUpdates, haptic, speak]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>, announcement?: string) => {
      setSettings((prev) => ({...prev, ...patch}));
      haptic('tap');
      if (announcement) {
        speak(announcement, {
          languageOverride: patch.language ?? settingsRef.current.language,
        });
      }
    },
    [haptic, speak],
  );

  const handleToggleAutoDetect = useCallback(() => {
    const next = !settingsRef.current.ocrAutoDetect;
    const langCfg = getLanguageConfig(settingsRef.current.language);
    const tr = i18n.getFixedT(langCfg.code);
    updateSettings(
      {ocrAutoDetect: next},
      next
        ? tr('ocrAutoDetectOn', {language: langCfg.name})
        : tr('ocrAutoDetectOff', {language: langCfg.name}),
    );
  }, [updateSettings]);

  // Dictation
  const stopDictation = useCallback(() => {
    recognizerRef.current?.stop();
    setIsDictating(false);
    setIsListening(false);
    setInterimTranscript('');
    if (textRef.current.trim()) {
      void persistText(textRef.current, 'dictation');
    }
    haptic('success');
    speak(i18n.t('dictationStopped'));
  }, [haptic, persistText, speak]);

  const startDictation = useCallback(() => {
    const tr = i18n.getFixedT(settingsRef.current.language);
    if (!isSpeechRecognitionSupported()) {
      haptic('error');
      speak(tr('speechUnsupported'), {assertive: true});
      return;
    }

    const handleDictationResult = (transcript: string, isFinal: boolean) => {
      const parsed = parseVoiceCommand(transcript, settingsRef.current.language);
      if (parsed.type === 'STOP_DICTATION') {
        stopDictation();
        return;
      }
      if (!isFinal) {
        setInterimTranscript(transcript);
        return;
      }
      setInterimTranscript('');
      setActiveText((prev) => {
        const spacer = prev.trim() ? ' ' : '';
        return `${prev.trim()}${spacer}${transcript.trim()}`;
      });
    };

    const handleRecognitionError = (code: string) => {
      setIsListening(false);
      setIsDictating(false);
      const tCur = i18n.getFixedT(settingsRef.current.language);
      haptic('error');
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        speak(tCur('micDenied'), {assertive: true});
      } else if (code === 'network') {
        speak(tCur('speechNetworkError'), {assertive: true});
      } else if (code === 'unsupported') {
        speak(tCur('speechUnsupported'), {assertive: true});
      }
    };

    const launchDictation = () => {
      if (!recognizerRef.current) {
        recognizerRef.current = new VoiceRecognizer();
      }
      setIsDictating(true);
      haptic('tap');
      speak(tr('dictationStarted'));

      window.setTimeout(() => {
        recognizerRef.current?.start(settingsRef.current.language, true, {
          onStart: () => setIsListening(true),
          onEnd: () => {
            setIsListening(false);
            if (isDictatingRef.current) {
              window.setTimeout(() => {
                if (isDictatingRef.current) {
                  recognizerRef.current?.start(settingsRef.current.language, true, {
                    onStart: () => setIsListening(true),
                    onEnd: () => setIsListening(false),
                    onResult: handleDictationResult,
                    onError: handleRecognitionError,
                  });
                }
              }, 200);
            }
          },
          onResult: handleDictationResult,
          onError: handleRecognitionError,
        });
      }, 900);
    };

    if (!permFlags.mic) {
      speak(tr('micPermissionPrompt', {appName: APP_CONFIG.APP_NAME}));
      setPermDialog({
        kind: 'mic',
        onAllowed: () => {
          markPermissionExplained('mic');
          setPermDialog(null);
          launchDictation();
        },
      });
    } else {
      launchDictation();
    }
  }, [haptic, markPermissionExplained, permFlags.mic, speak, stopDictation]);

  const handleToggleDictation = useCallback(() => {
    if (isDictatingRef.current) {
      stopDictation();
    } else {
      startDictation();
    }
  }, [startDictation, stopDictation]);

  // Voice command dispatcher (works in all languages + English always as fallback)
  const executeCommand = useCallback(
    (transcript: string) => {
      const cmd = parseVoiceCommand(transcript, settingsRef.current.language);
      const tr = i18n.getFixedT(settingsRef.current.language);

      switch (cmd.type) {
        case 'CHANGE_LANGUAGE':
          if (cmd.languageCode) {
            changeLanguage(cmd.languageCode);
          }
          return;
        case 'OPEN_LANGUAGE':
          navigateTo('language');
          return;
        case 'SCAN':
          navigateTo('scan');
          return;
        case 'CAPTURE':
          if (screenRef.current === 'scan' && scanActionRef.current) {
            scanActionRef.current.capture();
          } else {
            navigateTo('scan');
          }
          return;
        case 'RETAKE':
          if (screenRef.current === 'scan' && scanActionRef.current) {
            scanActionRef.current.retake();
          } else {
            navigateTo('scan');
          }
          return;
        case 'TOGGLE_AUTO_DETECT':
          handleToggleAutoDetect();
          return;
        case 'TYPE':
          navigateTo('type');
          return;
        case 'PASTE':
          if (screenRef.current !== 'type') {
            navigateTo('type');
          }
          void handlePaste();
          return;
        case 'CLEAR':
          handleClearText();
          return;
        case 'READ_TEXT':
          handleReadText();
          return;
        case 'START_DICTATION':
          if (screenRef.current !== 'type') {
            navigateTo('type');
          }
          startDictation();
          return;
        case 'STOP_DICTATION':
          stopDictation();
          return;
        case 'CONNECT':
          if (screenRef.current !== 'braille') {
            navigateTo('braille');
          }
          void handleConnectBle();
          return;
        case 'DISCONNECT':
          handleDisconnectBle();
          return;
        case 'SEND':
          if (screenRef.current !== 'braille') {
            navigateTo('braille');
          }
          void handleSendAllToBraille();
          return;
        case 'PLAY':
          if (screenRef.current !== 'braille') {
            navigateTo('braille');
          }
          if (brailleCellsRef.current.length === 0) {
            speak(tr('noTextForBraille'));
          } else {
            setIsPlaying(true);
            haptic('tap');
          }
          return;
        case 'PAUSE':
          setIsPlaying(false);
          haptic('tap');
          speak(tr('pausedSpeech'));
          return;
        case 'REPEAT':
          handleRepeat();
          return;
        case 'NEXT':
          handleStep('next');
          return;
        case 'PREVIOUS':
          handleStep('previous');
          return;
        case 'FASTER': {
          const nextSpeed = Math.min(
            3.0,
            Number((settingsRef.current.playbackSpeed + 0.3).toFixed(1)),
          );
          updateSettings(
            {playbackSpeed: nextSpeed},
            tr('speedChanged', {speed: nextSpeed}),
          );
          return;
        }
        case 'SLOWER': {
          const nextSpeed = Math.max(
            0.3,
            Number((settingsRef.current.playbackSpeed - 0.3).toFixed(1)),
          );
          updateSettings(
            {playbackSpeed: nextSpeed},
            tr('speedChanged', {speed: nextSpeed}),
          );
          return;
        }
        case 'HISTORY':
          navigateTo('history');
          return;
        case 'READ_HISTORY_ITEM': {
          const idx = cmd.itemNumber ?? 1;
          const entry = historyRef.current[idx - 1];
          if (!entry) {
            haptic('error');
            speak(tr('historyItemMissing', {index: idx}));
            return;
          }
          setActiveText(entry.content);
          haptic('success');
          speak(tr('historyItemSpeech', {index: idx, text: entry.content}));
          return;
        }
        case 'SETTINGS':
          navigateTo('settings');
          return;
        case 'HOME':
          navigateTo('home');
          return;
        case 'BACK':
          navigateBack();
          return;
        case 'HELP':
          haptic('tap');
          speak(tr(`help.${screenRef.current}`));
          return;
        case 'STOP':
          stopSpeaking();
          setIsPlaying(false);
          if (isDictatingRef.current) {
            recognizerRef.current?.stop();
            setIsDictating(false);
          }
          setIsListening(false);
          haptic('tap');
          return;
        case 'INSTALL':
          void handleInstallApp();
          return;
        case 'INCREASE_TEXT': {
          const nextSize =
            settingsRef.current.textSize === 'normal' ? 'large' : 'xlarge';
          updateSettings(
            {textSize: nextSize},
            tr('textSizeChanged', {
              size: nextSize === 'large' ? tr('sizeLarge') : tr('sizeXLarge'),
            }),
          );
          return;
        }
        case 'DECREASE_TEXT': {
          const nextSize =
            settingsRef.current.textSize === 'xlarge' ? 'large' : 'normal';
          updateSettings(
            {textSize: nextSize},
            tr('textSizeChanged', {
              size: nextSize === 'large' ? tr('sizeLarge') : tr('sizeNormal'),
            }),
          );
          return;
        }
        case 'HIGH_CONTRAST_ON':
          updateSettings(
            {theme: 'black-yellow'},
            tr('themeChanged', {theme: tr('themeBlackYellow')}),
          );
          return;
        case 'HIGH_CONTRAST_OFF':
          updateSettings(
            {theme: 'calm'},
            tr('themeChanged', {theme: tr('themeCalm')}),
          );
          return;
        case 'VOICE_OFF':
          speak(tr('voiceOffSpeech'), {force: true});
          window.setTimeout(() => {
            setSettings((prev) => ({...prev, voiceEnabled: false}));
          }, 900);
          return;
        case 'VOICE_ON':
          setSettings((prev) => ({...prev, voiceEnabled: true}));
          speak(tr('voiceOnSpeech'), {force: true});
          return;
        default:
          haptic('error');
          speak(tr('commandNotUnderstood'));
      }
    },
    [
      changeLanguage,
      handleClearText,
      handleConnectBle,
      handleDisconnectBle,
      handleInstallApp,
      handlePaste,
      handleReadText,
      handleRepeat,
      handleSendAllToBraille,
      handleStep,
      handleToggleAutoDetect,
      haptic,
      navigateBack,
      navigateTo,
      speak,
      startDictation,
      stopDictation,
      updateSettings,
    ],
  );

  // Command Voice Recognition starter
  const startCommandRecognition = useCallback(() => {
    const tr = i18n.getFixedT(settingsRef.current.language);
    if (!isSpeechRecognitionSupported()) {
      haptic('error');
      speak(tr('speechUnsupported'), {assertive: true});
      return;
    }

    if (!recognizerRef.current) {
      recognizerRef.current = new VoiceRecognizer();
    }

    stopSpeaking();
    isSpeakingRef.current = false;

    recognizerRef.current.start(settingsRef.current.language, false, {
      onStart: () => {
        setIsListening(true);
        setInterimTranscript('');
      },
      onResult: (transcript, isFinal) => {
        if (!isFinal) {
          setInterimTranscript(transcript);
          return;
        }
        setInterimTranscript('');
        setIsListening(false);
        executeCommand(transcript);
      },
      onError: (code) => {
        setIsListening(false);
        setInterimTranscript('');
        const tCur = i18n.getFixedT(settingsRef.current.language);
        if (code === 'no-speech' || code === 'aborted') {
          if (settingsRef.current.continuousListening && !isSpeakingRef.current) {
            window.setTimeout(() => {
              if (settingsRef.current.continuousListening && !isSpeakingRef.current) {
                startCommandRecognitionRef.current();
              }
            }, 350);
          }
          return;
        }
        haptic('error');
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setSettings((prev) => ({...prev, continuousListening: false}));
          speak(tCur('micDenied'), {assertive: true});
        } else if (code === 'network') {
          setSettings((prev) => ({...prev, continuousListening: false}));
          speak(tCur('speechNetworkError'), {assertive: true});
        } else if (code === 'unsupported') {
          speak(tCur('speechUnsupported'), {assertive: true});
        }
      },
      onEnd: () => {
        setIsListening(false);
        if (
          settingsRef.current.continuousListening &&
          !isSpeakingRef.current &&
          !isDictatingRef.current
        ) {
          window.setTimeout(() => {
            if (
              settingsRef.current.continuousListening &&
              !isSpeakingRef.current &&
              !isDictatingRef.current
            ) {
              startCommandRecognitionRef.current();
            }
          }, 400);
        }
      },
    });
  }, [executeCommand, haptic, speak]);

  startCommandRecognitionRef.current = startCommandRecognition;

  const handleToggleListen = useCallback(() => {
    if (isDictatingRef.current) {
      stopDictation();
      return;
    }

    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
      setInterimTranscript('');
      haptic('tap');
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      haptic('error');
      speak(i18n.t('speechUnsupported'), {assertive: true});
      return;
    }

    if (!permFlags.mic) {
      speak(i18n.t('micPermissionPrompt', {appName: APP_CONFIG.APP_NAME}));
      setPermDialog({
        kind: 'mic',
        onAllowed: () => {
          markPermissionExplained('mic');
          setPermDialog(null);
          haptic('tap');
          startCommandRecognition();
        },
      });
      return;
    }

    haptic('tap');
    startCommandRecognition();
  }, [
    haptic,
    isListening,
    markPermissionExplained,
    permFlags.mic,
    speak,
    startCommandRecognition,
    stopDictation,
  ]);

  const handleToggleContinuous = useCallback(() => {
    const next = !settingsRef.current.continuousListening;
    const tr = i18n.getFixedT(settingsRef.current.language);

    if (next && !isSpeechRecognitionSupported()) {
      haptic('error');
      speak(tr('speechUnsupported'), {assertive: true});
      return;
    }

    const applyToggle = () => {
      setSettings((prev) => ({...prev, continuousListening: next}));
      haptic('tap');
      speak(next ? tr('continuousOn') : tr('continuousOff'));
      if (!next) {
        recognizerRef.current?.stop();
        setIsListening(false);
      }
    };

    if (next && !permFlags.mic) {
      speak(tr('micPermissionPrompt', {appName: APP_CONFIG.APP_NAME}));
      setPermDialog({
        kind: 'mic',
        onAllowed: () => {
          markPermissionExplained('mic');
          setPermDialog(null);
          applyToggle();
        },
      });
    } else {
      applyToggle();
    }
  }, [haptic, markPermissionExplained, permFlags.mic, speak]);

  const screenTitleMap: Record<ScreenId, string> = {
    home: APP_CONFIG.APP_NAME,
    scan: t('scanTitle'),
    type: t('typeTitle'),
    braille: t('brailleTitle'),
    history: t('historyTitle'),
    settings: t('settingsTitle'),
    language: t('languageScreenTitle'),
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Skip to main content */}
      <a
        href="#main-content"
        className="sr-only-focusable fixed left-4 top-4 z-50 rounded-xl bg-[var(--accent-bg)] px-5 py-3 text-base font-bold text-[var(--accent-fg)]"
      >
        {t('skipToMain')}
      </a>

      {/* Screen-reader live regions */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {lastSpoken}
      </div>
      <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="true">
        {assertiveAnnouncement}
      </div>

      {/* Consistent Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
        <div className="mx-auto flex min-h-[68px] w-full max-w-6xl items-center justify-between gap-3 px-4 py-2 lg:px-8">
          {screen === 'home' ? (
            <>
              <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
                {APP_CONFIG.APP_NAME}
              </h1>
              <nav aria-label="Secondary screens" className="flex items-center gap-2">
                {!isInstalled && isInstallable && (
                  <button
                    type="button"
                    onClick={() => void handleInstallApp()}
                    className="flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[var(--accent-bg)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface-hover)]"
                  >
                    <Download className="h-5 w-5 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
                    <span className="hidden sm:inline">{t('installShort')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigateTo('history')}
                  className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface-hover)]"
                >
                  <HistoryIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{t('historyBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('settings')}
                  className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface-hover)]"
                >
                  <Settings className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{t('settingsBtn')}</span>
                </button>
              </nav>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={navigateBack}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-base font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface-hover)]"
              >
                <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t('backBtn')}</span>
              </button>

              <h1 className="truncate text-xl font-extrabold text-[var(--text-primary)]">
                {screenTitleMap[screen]}
              </h1>

              <button
                type="button"
                onClick={() => {
                  haptic('tap');
                  speak(t(`help.${screen}`));
                }}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-base font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface-hover)]"
              >
                <HelpCircle className="h-5 w-5 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
                <span>{t('helpBtn')}</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Missing TTS Voice Fallback Notice (in English, offering Switch to English) */}
      {missingVoiceLang && settings.language !== DEFAULT_LANGUAGE_CODE && (
        <div
          role="alert"
          className="border-b border-[var(--accent-bg)] bg-[var(--bg-surface)] px-4 py-3"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:px-4">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-[var(--text-primary)]">
              <VolumeX className="h-5 w-5 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
              <span>
                {i18n.getFixedT(DEFAULT_LANGUAGE_CODE)('noVoiceInstalled', {
                  language: missingVoiceLang,
                })}
              </span>
            </span>
            <button
              type="button"
              onClick={() => changeLanguage(DEFAULT_LANGUAGE_CODE)}
              className="min-h-[48px] rounded-xl bg-[var(--accent-bg)] px-4 py-2 text-sm font-bold text-[var(--accent-fg)] whitespace-nowrap shrink-0 hover:bg-[var(--accent-bg-hover)]"
            >
              {t('switchToEnglishBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="border-b border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-center text-sm font-semibold text-[var(--text-primary)]"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
            <span>{t('offlineNotice')}</span>
          </span>
        </div>
      )}

      {/* Main Content Area — One Task Per Screen */}
      <main id="main-content" className="flex flex-1 flex-col">
        {screen === 'home' && (
          <HomeScreen
            bleStatus={bleStatus}
            hasText={Boolean(activeText.trim())}
            isListening={isListening}
            continuousListening={settings.continuousListening}
            speechSupported={speechSupported}
            interimTranscript={interimTranscript}
            lastSpoken={lastSpoken}
            onNavigate={(dest) => navigateTo(dest)}
            onToggleListen={handleToggleListen}
            onToggleContinuous={handleToggleContinuous}
          />
        )}

        {screen === 'scan' && (
          <ScanScreen
            language={settings.language}
            ocrAutoDetect={settings.ocrAutoDetect}
            text={activeText}
            cameraPermissionExplained={permFlags.camera}
            onTextChange={handleTextChange}
            onToggleAutoDetect={handleToggleAutoDetect}
            onRequestCameraPermission={requestCameraPermission}
            onSpeak={(m) => speak(m)}
            onHaptic={haptic}
            onReadText={handleReadText}
            onGoToBraille={() => navigateTo('braille')}
            actionRef={scanActionRef}
          />
        )}

        {screen === 'type' && (
          <TypeScreen
            text={activeText}
            isDictating={isDictating}
            onTextChange={(val) => setActiveText(val)}
            onPaste={() => void handlePaste()}
            onToggleDictation={handleToggleDictation}
            onReadText={handleReadText}
            onClear={handleClearText}
            onGoToBraille={() => {
              if (activeText.trim()) {
                void persistText(activeText, 'type');
              }
              navigateTo('braille');
            }}
          />
        )}

        {screen === 'braille' && (
          <BrailleScreen
            language={settings.language}
            text={activeText}
            cells={brailleCells}
            brailleTableName={brailleResult.tableName}
            usedBrailleFallback={brailleResult.usedFallback}
            activeIndex={activeCellIndex}
            bleStatus={bleStatus}
            deviceName={deviceName}
            sendingBulk={sendingBulk}
            sendProgress={sendProgress}
            isPlaying={isPlaying}
            stepUnit={stepUnit}
            playbackSpeed={settings.playbackSpeed}
            playbackSpeakAloud={settings.playbackSpeakAloud}
            onConnect={() => void handleConnectBle()}
            onDisconnect={handleDisconnectBle}
            onSendAll={() => void handleSendAllToBraille()}
            onSelectCell={(idx) => {
              setIsPlaying(false);
              outputCellAt(idx, true);
            }}
            onPlayPause={handlePlayPause}
            onRepeat={handleRepeat}
            onPrev={() => handleStep('previous')}
            onNext={() => handleStep('next')}
            onChangeStepUnit={(unit) => {
              setStepUnit(unit);
              haptic('tap');
              speak(t('stepUnitChanged', {unit}));
            }}
            onChangeSpeed={(speed) => updateSettings({playbackSpeed: speed})}
            onToggleSpeakAloud={() =>
              updateSettings(
                {playbackSpeakAloud: !settings.playbackSpeakAloud},
                !settings.playbackSpeakAloud
                  ? t('spokenPlaybackOn')
                  : t('spokenPlaybackOff'),
              )
            }
            onSwitchToEnglish={() => changeLanguage(DEFAULT_LANGUAGE_CODE)}
            onGoToType={() => navigateTo('type')}
          />
        )}

        {screen === 'history' && (
          <HistoryScreen
            items={historyItems}
            onReadItem={(itemNumber) => {
              const entry = historyItems[itemNumber - 1];
              if (!entry) return;
              haptic('tap');
              speak(t('historyItemSpeech', {index: itemNumber, text: entry.content}));
            }}
            onUseItem={(entry) => {
              setActiveText(entry.content);
              navigateTo(
                'braille',
                t('historyLoaded', {words: countWords(entry.content)}),
              );
            }}
            onDeleteItem={(id) => {
              void deleteHistoryEntry(id).then(setHistoryItems);
              haptic('tap');
              speak(t('historyItemDeleted'));
            }}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            settings={settings}
            isInstallable={isInstallable}
            isInstalled={isInstalled}
            isIOS={isIOS}
            checkingUpdate={checkingUpdate}
            updateStatus={updateStatus}
            onOpenLanguageScreen={() => navigateTo('language')}
            onUpdateSettings={updateSettings}
            onInstallApp={() => void handleInstallApp()}
            onCheckUpdates={() => void handleCheckUpdates()}
          />
        )}

        {screen === 'language' && (
          <LanguageScreen
            currentLanguage={settings.language}
            onSelectLanguage={(code) => changeLanguage(code)}
          />
        )}
      </main>

      {/* Compact Voice Command Bar on sub-screens */}
      {screen !== 'home' && (
        <VoiceControlBar
          variant="compact"
          isListening={isListening}
          isDictating={isDictating}
          continuousListening={settings.continuousListening}
          speechSupported={speechSupported}
          interimTranscript={interimTranscript}
          lastSpoken={lastSpoken}
          onToggleListen={handleToggleListen}
          onToggleContinuous={handleToggleContinuous}
        />
      )}

      {/* Spoken Permission Explanation Dialog */}
      <PermissionDialog
        open={permDialog !== null}
        title={
          permDialog?.kind === 'camera'
            ? t('cameraAccessTitle')
            : t('micAccessTitle')
        }
        explanation={
          permDialog?.kind === 'camera'
            ? t('cameraPermissionPrompt', {appName: APP_CONFIG.APP_NAME})
            : t('micPermissionPrompt', {appName: APP_CONFIG.APP_NAME})
        }
        allowLabel={t('allowBtn')}
        cancelLabel={t('notNowBtn')}
        onAllow={() => permDialog?.onAllowed()}
        onCancel={() => {
          setPermDialog(null);
          haptic('tap');
          speak(t('permissionSkipped'));
        }}
      />
    </div>
  );
}
