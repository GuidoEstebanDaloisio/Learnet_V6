import { useEffect, useRef } from 'react';
import type { AppNotification } from '../types';

// Avisos en vivo dentro del navegador
const LIVE_EVENT = 'learnet:notification';

export function emitLive(n: AppNotification) {
  window.dispatchEvent(new CustomEvent<AppNotification>(LIVE_EVENT, { detail: n }));
}

// Ejecutar onEvent cuando llega una notificación de esos tipos
export function useLiveRefresh(types: AppNotification['type'][] | 'all', onEvent: () => void) {
  const cb = useRef(onEvent);
  cb.current = onEvent;
  const key = types === 'all' ? 'all' : types.join(',');
  useEffect(() => {
    const handler = (e: Event) => {
      const n = (e as CustomEvent<AppNotification>).detail;
      if (key === 'all' || key.split(',').includes(n.type)) cb.current();
    };
    window.addEventListener(LIVE_EVENT, handler);
    return () => window.removeEventListener(LIVE_EVENT, handler);
  }, [key]);
}
