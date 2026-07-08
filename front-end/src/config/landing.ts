export const LANDING_PATH = "/landing";

export function getLandingBaseUrl(): string {
  return `${window.location.origin}${LANDING_PATH}`;
}
