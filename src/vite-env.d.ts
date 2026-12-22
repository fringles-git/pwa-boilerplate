/// <reference types="vite-plus/client" />

interface ImportMetaEnv {
  /** Address of the sync endpoint, such as `/api/sync`. Sync is off without it. */
  readonly VITE_SYNC_URL?: string;
}

/** Set in vite.config.ts. */
declare const __APP_VERSION__: string;
declare const __AUTO_UPDATE__: boolean;
