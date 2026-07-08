const REPORTING_API_URL = import.meta.env.VITE_REPORTING_API_URL ?? "http://localhost:4004";
const ATTRIBUTION_API_URL = import.meta.env.VITE_ATTRIBUTION_API_URL ?? "http://localhost:4002";

export { ATTRIBUTION_API_URL };

const STORAGE_KEY = "attribution.apiKey";

export function getStoredApiKey(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}

export function setStoredApiKey(key: string | null): void {
  if (key) {
    localStorage.setItem(STORAGE_KEY, key);
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
  apiKeyOverride?: string,
): Promise<T> {
  const apiKey = apiKeyOverride ?? getStoredApiKey();
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (apiKey) {
    headers["x-api-key"] = apiKey;
  }

  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body?.error === "string") {
        message = body.error;
      }
    } catch {
      /* empty */
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function reportingGet<T>(path: string): Promise<T> {
  return request<T>(REPORTING_API_URL, path);
}

export function reportingPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>(REPORTING_API_URL, path, { method: "POST", body: JSON.stringify(body) });
}

export function attributionGet<T>(path: string): Promise<T> {
  return request<T>(ATTRIBUTION_API_URL, path);
}

export function attributionPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>(ATTRIBUTION_API_URL, path, { method: "POST", body: JSON.stringify(body) });
}

export async function attributionUpload<T>(path: string, file: File): Promise<T> {
  const apiKey = getStoredApiKey();
  const headers: Record<string, string> = {};
  if (apiKey) {
    headers["x-api-key"] = apiKey;
  }

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${ATTRIBUTION_API_URL}${path}`, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body?.error === "string") {
        message = body.error;
      }
    } catch {
      /* empty */
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export function verifyApiKey(apiKey: string): Promise<{ apps: { app_id: string; name: string }[] }> {
  return request(REPORTING_API_URL, "/v1/apps", {}, apiKey);
}
