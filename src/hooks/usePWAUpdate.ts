import {useCallback, useEffect, useRef, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';
import {APP_CONFIG} from '../config/app.config';

const LAST_VERSION_KEY = 'sparsha_last_seen_version';
const PENDING_ANNOUNCE_KEY = 'sparsha_update_pending_announce';

export function usePWAUpdate(onUpdatedLaunch: () => void) {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const [checking, setChecking] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'up-to-date' | 'update-ready'>('idle');
  const announcedRef = useRef(false);

  useEffect(() => {
    // Check if an update was applied since the last launch
    const prevVersion = localStorage.getItem(LAST_VERSION_KEY);
    const pendingAnnounce = localStorage.getItem(PENDING_ANNOUNCE_KEY);

    if (!announcedRef.current && (pendingAnnounce === '1' || (prevVersion && prevVersion !== APP_CONFIG.APP_VERSION))) {
      announcedRef.current = true;
      localStorage.removeItem(PENDING_ANNOUNCE_KEY);
      localStorage.setItem(LAST_VERSION_KEY, APP_CONFIG.APP_VERSION);
      onUpdatedLaunch();
    } else if (!prevVersion) {
      localStorage.setItem(LAST_VERSION_KEY, APP_CONFIG.APP_VERSION);
    }

    const onControllerChange = () => {
      // Mark that a new SW activated so the next launch announces the update
      localStorage.setItem(PENDING_ANNOUNCE_KEY, '1');
      setUpdateStatus('update-ready');
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    }

    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          registrationRef.current = registration;
        }
      },
      onNeedRefresh() {
        // autoUpdate applies cleanly on next launch; flag announcement
        localStorage.setItem(PENDING_ANNOUNCE_KEY, '1');
        setUpdateStatus('update-ready');
      },
    });

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
    };
  }, [onUpdatedLaunch]);

  const checkForUpdates = useCallback(async (): Promise<'update-ready' | 'up-to-date'> => {
    setChecking(true);
    try {
      const reg =
        registrationRef.current ??
        ('serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined);

      if (reg) {
        registrationRef.current = reg;
        await reg.update();
        if (reg.waiting || reg.installing) {
          localStorage.setItem(PENDING_ANNOUNCE_KEY, '1');
          setUpdateStatus('update-ready');
          return 'update-ready';
        }
      }
      setUpdateStatus('up-to-date');
      return 'up-to-date';
    } catch {
      setUpdateStatus('up-to-date');
      return 'up-to-date';
    } finally {
      setChecking(false);
    }
  }, []);

  return {checking, updateStatus, checkForUpdates};
}
