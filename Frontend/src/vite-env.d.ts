/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_UPLOADS_URL: string;
  readonly VITE_APP_NAME: string;
  readonly VITE_SESSION_DURATION_MIN: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
