import axios, { AxiosError } from 'axios';
import { env } from '../config/env';
import { logError } from '../utils/logger';

export const TOKEN_KEY = 'learnet_token';

export const api = axios.create({ baseURL: env.apiUrl });

// Adjunta el JWT guardado en localStorage a cada request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

type Listener = () => void;
let onUnauthorized: Listener = () => undefined;
/** El store registra qué hacer cuando el token expira (cerrar sesión) */
export const setUnauthorizedHandler = (fn: Listener) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ message?: string }>) => {
    const status = error.response?.status;
    if (status === 401 && localStorage.getItem(TOKEN_KEY) && !error.config?.url?.includes('/auth/login')) {
      onUnauthorized();
    }
    if (!status || status >= 500) logError(`Error de API ${error.config?.method?.toUpperCase()} ${error.config?.url}`, error.message);
    return Promise.reject(error);
  },
);

/** Mensaje legible a partir de un error de axios */
export function errorMessage(err: unknown, fallback = 'Ocurrió un error inesperado'): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return 'No se pudo conectar con el servidor. Revisá que el backend esté corriendo.';
    return (err.response.data as { message?: string })?.message ?? fallback;
  }
  return err instanceof Error ? err.message : fallback;
}
