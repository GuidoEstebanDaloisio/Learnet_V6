import { env } from '../config/env';

/**
 * Logueo de errores del frontend: se muestran en consola y se envían al backend
 * (POST /api/logs) para que queden registrados en logs/error.log.
 */
export function logError(message: string, extra?: unknown) {
  console.error(`[Learnet] ${message}`, extra ?? '');
  try {
    const body = JSON.stringify({
      message,
      extra: extra instanceof Error ? { name: extra.name, message: extra.message, stack: extra.stack } : extra,
      url: window.location.href,
      userAgent: navigator.userAgent,
    });
    // keepalive permite que el envío termine aunque se esté cerrando la página
    void fetch(`${env.apiUrl}/logs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(
      () => undefined,
    );
  } catch {
    /* si falla el logueo no hacemos nada más */
  }
}

export function installGlobalErrorLogging() {
  window.addEventListener('error', (e) => logError(e.message, e.error));
  window.addEventListener('unhandledrejection', (e) => logError('Promesa rechazada sin manejar', e.reason));
}
