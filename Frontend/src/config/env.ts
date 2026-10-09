/** Variables de entorno del frontend (ver .env.example). Vite solo expone las que empiezan con VITE_ */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api',
  uploadsUrl: import.meta.env.VITE_UPLOADS_URL ?? 'http://localhost:4000',
  appName: import.meta.env.VITE_APP_NAME ?? 'Learnet',
  sessionDurationMin: Number(import.meta.env.VITE_SESSION_DURATION_MIN ?? 60),
};
