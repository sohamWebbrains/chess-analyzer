import { useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

const wasSaved = () => Boolean(navigator.serviceWorker?.controller);

export function useOffline(canStart) {
  const [isSaved, setIsSaved] = useState(wasSaved);
  const [hasUpdate, setHasUpdate] = useState(false);
  const update = useRef(null);

  useEffect(() => {
    if (!canStart || update.current) return;
    update.current = registerSW({
      immediate: true,
      onNeedRefresh: () => setHasUpdate(true),
      onOfflineReady: () => setIsSaved(true),
    });
  }, [canStart]);

  const applyUpdate = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    update.current();
  };

  return { isSaved, hasUpdate, applyUpdate, postpone: () => setHasUpdate(false) };
}
