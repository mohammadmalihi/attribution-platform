import { init, track } from "@attribution/web-sdk";

let initialized = false;

export function initLandingTracking(): void {
  if (initialized) {
    return;
  }
  initialized = true;
  init(import.meta.env.VITE_TRACKING_APP_KEY, {
    apiUrl: import.meta.env.VITE_COLLECTOR_API_URL,
    autoPageView: true,
    autoSession: true,
  });
}

export function trackDownload(properties: Record<string, unknown> = {}): void {
  track("download_clicked", properties);
}
