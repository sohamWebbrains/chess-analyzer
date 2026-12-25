import { useEffect } from 'react';

function release(area) {
  area.querySelectorAll('[tabindex="0"]').forEach((element) => element.setAttribute('tabindex', '-1'));
}

export function useUntabbable(area) {
  useEffect(() => {
    const element = area.current;
    release(element);
    const observer = new MutationObserver(() => release(element));
    observer.observe(element, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [area]);
}
