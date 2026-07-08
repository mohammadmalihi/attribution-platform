/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REPORTING_API_URL: string;
  readonly VITE_ATTRIBUTION_API_URL: string;
  readonly VITE_COLLECTOR_API_URL: string;
  readonly VITE_TRACKING_APP_KEY: string;
  readonly VITE_TRACKING_APP_ID: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
