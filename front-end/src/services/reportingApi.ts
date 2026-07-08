import type {
  ApiKey,
  AppBuildInfo,
  AppRecord,
  CreatedApp,
  CreateLinkInput,
  DateRangePreset,
  FunnelStep,
  LandingEngagementRow,
  MetricCardData,
  RetentionRow,
  SourceBreakdown,
  TimeSeriesPoint,
  TrackingLink,
} from "@/types";
import {
  ATTRIBUTION_API_URL,
  attributionGet,
  attributionPost,
  attributionUpload,
  reportingGet,
  reportingPost,
} from "./apiClient";
import { resolvePresetRange } from "@/utils/dateRange";

const CONVERSION_EVENT_NAMES = ["signup", "purchase"];
const FUNNEL_STEPS = ["page_view", "session_start", "signup", "purchase"];

interface ConversionsRow {
  source: string | null;
  event_name: string | null;
  count: number;
}

interface ConversionsResponse {
  rows: ConversionsRow[];
  total: number;
}

interface TimeseriesResponse {
  points: { date: string; events: number; conversions: number }[];
}

interface RetentionResponse {
  rows: { source: string | null; retention_rate: Record<string, number> }[];
}

interface FunnelResponse {
  steps: { event_name: string; count: number }[];
}

interface LtvRow {
  key: string;
  revenue: number;
}

interface LtvResponse {
  rows: LtvRow[];
}

interface AppsResponse {
  apps: {
    app_id: string;
    name: string;
    platform: string;
    events_30d: number;
    status: "active" | "paused";
    created_at: string;
  }[];
}

interface LinksResponse {
  links: {
    link_id: string;
    url: string;
    source: string | null;
    medium: string | null;
    campaign: string | null;
    content: string | null;
    click_count: number;
  }[];
}

interface CreateLinkResponse {
  link_id: string;
  url: string;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
}

interface KeysResponse {
  keys: { key_preview: string; label: string | null; created_at: string; revoked: boolean }[];
}

interface BuildInfoResponse {
  available: boolean;
  original_filename?: string;
  content_type?: string;
  size_bytes?: number;
  uploaded_at?: string;
}

interface LandingEngagementResponse {
  rows: { source: string; campaign: string | null; views: number; downloads: number }[];
  totals: { views: number; downloads: number };
}

function previousRange(range: { from: string; to: string }): { from: string; to: string } {
  const from = new Date(range.from).getTime();
  const to = new Date(range.to).getTime();
  const span = to - from;
  return { from: new Date(from - span).toISOString(), to: new Date(from).toISOString() };
}

function percentDelta(current: number, previous: number): number {
  if (previous === 0) {
    return current > 0 ? 100 : 0;
  }
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

async function sumConversionsQuery(
  range: { from: string; to: string },
  groupBy: string,
  eventNames?: string[],
): Promise<ConversionsResponse> {
  const params = new URLSearchParams({
    from: range.from,
    to: range.to,
    group_by: groupBy,
    page_size: "200",
  });
  if (eventNames) {
    params.set("event_names", eventNames.join(","));
  }
  return reportingGet<ConversionsResponse>(`/v1/reports/conversions?${params.toString()}`);
}

export const reportingApi = {
  getMetricCards: async (preset: DateRangePreset = "30d"): Promise<MetricCardData[]> => {
    const range = resolvePresetRange(preset);
    const prior = previousRange(range);

    const [currentAll, currentConv, currentLtv, priorAll, priorConv, priorLtv] = await Promise.all([
      sumConversionsQuery(range, "event_name"),
      sumConversionsQuery(range, "event_name", CONVERSION_EVENT_NAMES),
      reportingGet<LtvResponse>(
        `/v1/reports/ltv?${new URLSearchParams({ from: range.from, to: range.to, group_by: "source" }).toString()}`,
      ),
      sumConversionsQuery(prior, "event_name"),
      sumConversionsQuery(prior, "event_name", CONVERSION_EVENT_NAMES),
      reportingGet<LtvResponse>(
        `/v1/reports/ltv?${new URLSearchParams({ from: prior.from, to: prior.to, group_by: "source" }).toString()}`,
      ),
    ]);

    const sum = (rows: ConversionsRow[]) => rows.reduce((total, row) => total + row.count, 0);
    const sumRevenue = (rows: LtvRow[]) => rows.reduce((total, row) => total + row.revenue, 0);

    const events = sum(currentAll.rows);
    const priorEvents = sum(priorAll.rows);
    const conversions = sum(currentConv.rows);
    const priorConversions = sum(priorConv.rows);
    const revenue = sumRevenue(currentLtv.rows);
    const priorRevenue = sumRevenue(priorLtv.rows);

    return [
      {
        key: "conversions",
        labelKey: "metric.conversions",
        value: conversions,
        delta: percentDelta(conversions, priorConversions),
        format: "number",
      },
      {
        key: "events",
        labelKey: "metric.events",
        value: events,
        delta: percentDelta(events, priorEvents),
        format: "number",
      },
      {
        key: "revenue",
        labelKey: "metric.revenue",
        value: revenue,
        delta: percentDelta(revenue, priorRevenue),
        format: "currency",
      },
      {
        key: "roas",
        labelKey: "metric.roas",
        value: conversions > 0 ? Number((revenue / conversions).toFixed(2)) : 0,
        delta: 0,
        format: "number",
      },
    ];
  },

  getConversionSeries: async (preset: DateRangePreset = "30d"): Promise<TimeSeriesPoint[]> => {
    const range = resolvePresetRange(preset);
    const params = new URLSearchParams({ from: range.from, to: range.to });
    const data = await reportingGet<TimeseriesResponse>(`/v1/reports/timeseries?${params.toString()}`);
    return data.points.map((point) => ({
      date: new Date(point.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      conversions: point.conversions,
      events: point.events,
    }));
  },

  getSourceBreakdown: async (preset: DateRangePreset = "30d"): Promise<SourceBreakdown[]> => {
    const range = resolvePresetRange(preset);
    const [conversions, ltv] = await Promise.all([
      sumConversionsQuery(range, "source"),
      reportingGet<LtvResponse>(
        `/v1/reports/ltv?${new URLSearchParams({ from: range.from, to: range.to, group_by: "source" }).toString()}`,
      ),
    ]);

    const revenueBySource = new Map(ltv.rows.map((row) => [row.key, row.revenue]));
    const total = conversions.rows.reduce((sum, row) => sum + row.count, 0) || 1;

    return conversions.rows.map((row) => ({
      source: row.source ?? "unknown",
      conversions: row.count,
      revenue: revenueBySource.get(row.source ?? "") ?? 0,
      share: Number(((row.count / total) * 100).toFixed(1)),
    }));
  },

  getRetention: async (): Promise<RetentionRow[]> => {
    const data = await reportingGet<RetentionResponse>("/v1/reports/retention");
    return data.rows.map((row) => ({
      source: row.source ?? "all",
      day1: Math.round((row.retention_rate["1"] ?? 0) * 100),
      day7: Math.round((row.retention_rate["7"] ?? 0) * 100),
      day30: Math.round((row.retention_rate["30"] ?? 0) * 100),
    }));
  },

  getFunnel: async (): Promise<FunnelStep[]> => {
    const data = await reportingPost<FunnelResponse>("/v1/reports/funnel", { steps: FUNNEL_STEPS });
    return data.steps.map((step) => ({ step: step.event_name, users: step.count }));
  },

  getApps: async (): Promise<AppRecord[]> => {
    const data = await reportingGet<AppsResponse>("/v1/apps");
    return data.apps.map((app) => ({
      id: app.app_id,
      name: app.name,
      platform: app.platform,
      events30d: app.events_30d,
      status: app.status,
      createdAt: app.created_at,
    }));
  },

  createApp: async (name: string): Promise<CreatedApp> => {
    const data = await reportingPost<{ app_id: string; name: string; app_key: string }>(
      "/v1/apps",
      { name },
    );
    return { appId: data.app_id, name: data.name, appKey: data.app_key };
  },

  getTrackingLinks: async (): Promise<TrackingLink[]> => {
    const data = await attributionGet<LinksResponse>("/v1/links");
    return data.links.map((link) => ({
      id: link.link_id,
      campaign: link.campaign ?? "",
      source: link.source ?? "",
      medium: link.medium ?? "",
      content: link.content ?? "",
      url: link.url,
      clicks: link.click_count,
    }));
  },

  createTrackingLink: async (input: CreateLinkInput): Promise<TrackingLink> => {
    const created = await attributionPost<CreateLinkResponse>("/v1/links", {
      destination_url: input.baseUrl,
      source: input.source,
      medium: input.medium,
      campaign: input.campaign,
      content: input.content,
    });
    return {
      id: created.link_id,
      campaign: created.campaign ?? "",
      source: created.source ?? "",
      medium: created.medium ?? "",
      content: created.content ?? "",
      url: created.url,
      clicks: 0,
    };
  },

  getApiKeys: async (): Promise<ApiKey[]> => {
    const data = await reportingGet<KeysResponse>("/v1/keys");
    return data.keys.map((key) => ({
      id: `${key.key_preview}_${key.created_at}`,
      label: key.label ?? key.key_preview,
      keyPreview: key.key_preview,
      scope: "write",
      createdAt: key.created_at,
      lastUsed: null,
    }));
  },

  createApiKey: async (label: string): Promise<void> => {
    await reportingPost("/v1/keys", { label });
  },

  getLandingEngagement: async (
    preset: DateRangePreset = "30d",
  ): Promise<{ rows: LandingEngagementRow[]; totals: { views: number; downloads: number } }> => {
    const range = resolvePresetRange(preset);
    const params = new URLSearchParams({ from: range.from, to: range.to });
    const data = await reportingGet<LandingEngagementResponse>(
      `/v1/reports/landing-engagement?${params.toString()}`,
    );
    return data;
  },

  getAppBuildInfo: async (appId: string): Promise<AppBuildInfo> => {
    const data = await attributionGet<BuildInfoResponse>(`/v1/apps/${appId}/build/info`);
    return {
      available: data.available,
      originalFilename: data.original_filename,
      contentType: data.content_type,
      sizeBytes: data.size_bytes,
      uploadedAt: data.uploaded_at,
    };
  },

  uploadAppBuild: (appId: string, file: File): Promise<unknown> =>
    attributionUpload(`/v1/apps/${appId}/build`, file),

  getAppBuildDownloadUrl: (appId: string): string => `${ATTRIBUTION_API_URL}/v1/apps/${appId}/build`,
};
