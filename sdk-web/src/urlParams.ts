const MARKETING_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'click_id',
] as const;

export interface MarketingParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  click_id?: string;
}

export const captureMarketingParams = (url: string): MarketingParams | undefined => {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  const result: MarketingParams = {};
  for (const key of MARKETING_KEYS) {
    const value = parsed.searchParams.get(key);
    if (value) {
      result[key] = value;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
};

const MARKETING_STORAGE_KEY = 'attribution:marketing';

export const persistMarketingParams = (params: MarketingParams, storage: Storage): void => {
  try {
    storage.setItem(MARKETING_STORAGE_KEY, JSON.stringify(params));
  } catch {
    return;
  }
};

export const readPersistedMarketingParams = (storage: Storage): MarketingParams | undefined => {
  try {
    const raw = storage.getItem(MARKETING_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MarketingParams) : undefined;
  } catch {
    return undefined;
  }
};
