import { useEffect, useState, useSyncExternalStore } from 'react';

const SLOW_AFTER = 500;

const isLoading = (share) => share !== null && share < 1;

export const useReaderSettled = (vision) => useSyncExternalStore(vision.subscribe, () => !isLoading(vision.loadedShare()));

export function useReaderProgress(vision) {
  const share = useSyncExternalStore(vision.subscribe, vision.loadedShare);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, []);

  return isSlow && isLoading(share) ? share : null;
}
