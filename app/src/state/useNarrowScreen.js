import { useSyncExternalStore } from 'react';

const NARROW = '(max-width: 759px)';

function subscribe(listener) {
  const query = window.matchMedia(NARROW);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export const useNarrowScreen = () => useSyncExternalStore(subscribe, () => window.matchMedia(NARROW).matches);
