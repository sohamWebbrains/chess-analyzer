import { useEffect, useRef } from 'react';

const EVENTS = ['pointerup', 'touchend'];

const squareAt = (x, y) => document.elementsFromPoint(x, y).map((element) => element.closest('[data-square]')).find(Boolean)?.dataset.square ?? null;

export function useReleasedSquare() {
  const square = useRef(null);

  useEffect(() => {
    const note = (event) => {
      const { clientX, clientY } = event.changedTouches?.[0] ?? event;
      square.current = squareAt(clientX, clientY);
    };
    EVENTS.forEach((name) => window.addEventListener(name, note, true));
    return () => EVENTS.forEach((name) => window.removeEventListener(name, note, true));
  }, []);

  return square;
}
